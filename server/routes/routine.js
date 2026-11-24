// GET /api/routine                  personalised AM / PM routine (profile + latest scan)
// GET /api/routine/products?term=   ranked product suggestions for one step
// GET /api/routine/search?q=        look up a product by name (for the label checker)
import { Router } from "express";
import { one } from "../lib/db.js";
import { HttpError, auth, wrap } from "../lib/http.js";
import { buildRoutine } from "../lib/advice.js";
import { findProducts, suggest } from "../lib/products.js";
import { analyzerProfile, getProfile } from "./profile.js";

const router = Router();

router.get("/", auth, (req, res) => {
  const profile = getProfile(req.user.id);
  const row = one("SELECT result, created_at FROM scans WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1", req.user.id);
  const scan = row ? JSON.parse(row.result) : null;
  res.json({ ...buildRoutine(profile, scan), based_on: { profile: profile.set, scan_date: row?.created_at || null } });
});

router.get("/products", auth, wrap(async (req, res) => {
  const term = String(req.query.term || "").trim().slice(0, 60);
  if (!term) throw new HttpError(400, "Missing search term.");
  const contains = String(req.query.contains || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const fallback = String(req.query.fallback || "").trim().slice(0, 40);
  res.json(await suggest(term, analyzerProfile(getProfile(req.user.id)), { fallback, mustContain: contains }));
}));

router.get("/search", auth, wrap(async (req, res) => {
  const q = String(req.query.q || "").trim().slice(0, 80);
  if (q.length < 2) throw new HttpError(400, "Type a product name.");
  res.json(await findProducts(q));
}));

export default router;
