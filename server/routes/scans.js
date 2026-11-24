// Selfie scans
// POST /api/scans            photo (+ optional 68 face landmarks from the browser) -> analysis
// GET  /api/scans            history          GET /api/scans/progress   scores over time
// GET  /api/scans/:id        one scan         DELETE /api/scans/:id
import { Router } from "express";
import rateLimit from "express-rate-limit";
import fs from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { all, one, run } from "../lib/db.js";
import { HttpError, auth, upload, wrap } from "../lib/http.js";
import { UPLOAD_DIR, deleteImage, publicUrl, saveImage } from "../lib/storage.js";
import { analyzeFace } from "../lib/analyzer.js";
import { METRIC_INFO, TIPS, dermatologistNotes, ruleSummary } from "../lib/advice.js";
import { remediesFor } from "../lib/remedies.js";
import { writeSummary } from "../ai/gemini.js";
import { analyzerProfile, getProfile } from "./profile.js";

const router = Router();
const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 60, keyGenerator: (req) => req.user.id, // runs after auth, so there is always a user
  message: { message: "That's a lot of scans in one hour. Take a break and try again later." } });

export function toScan(row, { full = true } = {}) {
  const result = JSON.parse(row.result);
  const base = {
    id: row.id, photo: publicUrl(row.photo), skin_score: row.skin_score, created_at: row.created_at,
    overall: result.overall, levels: result.levels, skin_type_guess: result.skin_type_guess,
  };
  if (!full) return base;
  const heat = JSON.parse(row.heatmaps);
  return {
    ...base, ...result, summary: row.summary, summary_by: row.summary_by,
    heatmaps: Object.fromEntries(Object.entries(heat).map(([k, v]) => [k, publicUrl(v)])),
    tips: Object.fromEntries(result.concerns.map((c) => [c.metric, TIPS[METRIC_INFO[c.metric].concern]])),
    findings: result.findings || [],
    remedies: remediesFor(result.findings),
    dermatologist: dermatologistNotes(result.overall),
  };
}

const parseLandmarks = (b) => {
  if (!b.landmarks) return {};
  try {
    const landmarks = JSON.parse(b.landmarks);
    const width = Number(b.width), height = Number(b.height);
    if (Array.isArray(landmarks) && landmarks.length === 68 && width > 0 && height > 0) return { landmarks, width, height };
  } catch { /* ignore broken landmarks: the analyzer finds the face itself */ }
  return {};
};

router.post("/", auth, limiter, upload.single("photo"), wrap(async (req, res) => {
  if (!req.file) throw new HttpError(400, "Please add a selfie.");
  const b = req.body || {};
  const saved = await saveImage(req.file.buffer, req.user.id, { maxSize: 1280 });
  const id = nanoid(12);
  let result;
  try {
    result = await analyzeFace(saved.buffer, parseLandmarks(b));
  } catch (err) {
    await deleteImage(saved.rel); // don't keep photos we couldn't analyse
    throw err;
  }
  const { heatmaps, ...rest } = result;
  const heatFiles = {};
  for (const [metric, b64] of Object.entries(heatmaps)) {
    const rel = `${req.user.id}/${id}-${metric}.png`;
    await fs.writeFile(path.join(UPLOAD_DIR, rel), Buffer.from(b64, "base64"));
    heatFiles[metric] = rel;
  }

  const profile = getProfile(req.user.id);
  let summary = null, by = "rules";
  try {
    summary = await writeSummary(rest, analyzerProfile(profile), req.user.name);
    if (summary) by = "gemini";
  } catch (err) {
    console.warn("Gemini summary skipped:", err.message);
  }
  summary ||= ruleSummary(rest, req.user.name);

  run(`INSERT INTO scans (id, user_id, photo, heatmaps, result, skin_score, summary, summary_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    id, req.user.id, saved.rel, JSON.stringify(heatFiles), JSON.stringify(rest), rest.skin_score, summary, by);
  res.status(201).json(toScan(one("SELECT * FROM scans WHERE id = ?", id)));
}));

router.get("/", auth, (req, res) =>
  res.json(all("SELECT * FROM scans WHERE user_id = ? ORDER BY created_at DESC, rowid DESC", req.user.id).map((r) => toScan(r, { full: false }))));

router.get("/progress", auth, (req, res) => {
  const rows = all("SELECT * FROM scans WHERE user_id = ? ORDER BY created_at ASC, rowid ASC", req.user.id).map((r) => toScan(r, { full: false }));
  const first = rows[0], last = rows.at(-1);
  const change = first && last && rows.length > 1
    ? Object.fromEntries(Object.keys(last.overall).map((k) => [k, Math.round((last.overall[k] - first.overall[k]) * 10) / 10]))
    : null;
  res.json({ scans: rows, change, score_change: change ? Math.round(last.skin_score - first.skin_score) : null });
});

const ownScan = (req) => {
  const row = one("SELECT * FROM scans WHERE id = ? AND user_id = ?", req.params.id, req.user.id);
  if (!row) throw new HttpError(404, "Scan not found.");
  return row;
};

router.get("/:id", auth, wrap(async (req, res) => res.json(toScan(ownScan(req)))));

router.delete("/:id", auth, wrap(async (req, res) => {
  const row = ownScan(req);
  await deleteImage(row.photo);
  for (const rel of Object.values(JSON.parse(row.heatmaps))) await deleteImage(rel);
  run("DELETE FROM scans WHERE id = ?", row.id);
  res.json({ message: "Scan deleted." });
}));

export default router;
