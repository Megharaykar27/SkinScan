// Ingredient label checks
// POST /api/labels   { text, name, source } or multipart with an "image" (read by Gemini when a key is set)
// GET  /api/labels   history     GET /api/labels/:id     DELETE /api/labels/:id
import { Router } from "express";
import { nanoid } from "nanoid";
import sharp from "sharp";
import { all, one, run } from "../lib/db.js";
import { HttpError, auth, upload, wrap } from "../lib/http.js";
import { analyzeLabel } from "../lib/analyzer.js";
import { readLabel } from "../ai/gemini.js";
import { analyzerProfile, getProfile } from "./profile.js";

const router = Router();

const toLabel = (row, full = true) => ({
  id: row.id, name: row.name, source: row.source, score: row.score, verdict: row.verdict, created_at: row.created_at,
  ...(full ? { text: row.text, ...JSON.parse(row.result) } : {}),
});

router.post("/", auth, upload.single("image"), wrap(async (req, res) => {
  const b = req.body || {};
  let text = String(b.text || "").slice(0, 20_000);
  let name = String(b.name || "").trim().slice(0, 80);
  let source = ["photo", "text", "product"].includes(b.source) ? b.source : "text";
  let readBy = source === "photo" ? "ocr" : null;

  if (req.file) {
    try {
      const jpeg = await sharp(req.file.buffer).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg().toBuffer();
      const read = await readLabel(jpeg);
      if (read?.text) {
        text = read.text;
        readBy = "gemini";
        if (!name && read.product) name = read.product.slice(0, 80);
      }
    } catch (err) {
      console.warn("Gemini label reading skipped:", err.message);
    }
  }
  if (text.trim().length < 3) throw new HttpError(400, "We couldn't read any ingredients. Try a sharper photo or type them in.");

  const result = await analyzeLabel(text, analyzerProfile(getProfile(req.user.id)));
  if (!result.items.length || !result.summary.matched) throw new HttpError(422, "We couldn't find an ingredient list in that text. Make sure the photo shows the 'Ingredients' section.");
  const id = nanoid(12);
  run("INSERT INTO labels (id, user_id, name, source, text, result, score, verdict) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    id, req.user.id, name || "Unnamed product", source, text, JSON.stringify({ ...result, read_by: readBy }),
    result.summary.score, result.summary.verdict);
  res.status(201).json(toLabel(one("SELECT * FROM labels WHERE id = ?", id)));
}));

router.get("/", auth, (req, res) =>
  res.json(all("SELECT * FROM labels WHERE user_id = ? ORDER BY created_at DESC, rowid DESC", req.user.id).map((r) => toLabel(r, false))));

const ownLabel = (req) => {
  const row = one("SELECT * FROM labels WHERE id = ? AND user_id = ?", req.params.id, req.user.id);
  if (!row) throw new HttpError(404, "Label check not found.");
  return row;
};

router.get("/:id", auth, (req, res) => res.json(toLabel(ownLabel(req))));

router.delete("/:id", auth, (req, res) => {
  run("DELETE FROM labels WHERE id = ?", ownLabel(req).id);
  res.json({ message: "Deleted." });
});

export default router;
