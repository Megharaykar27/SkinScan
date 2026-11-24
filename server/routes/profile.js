// GET /api/profile · PUT /api/profile — what the user tells us about their skin
import { Router } from "express";
import { one, run } from "../lib/db.js";
import { HttpError, auth, wrap } from "../lib/http.js";
import { CONCERNS } from "../lib/advice.js";

const router = Router();
const TYPES = ["oily", "dry", "combination", "normal"];

export function getProfile(userId) {
  const row = one("SELECT * FROM profiles WHERE user_id = ?", userId);
  if (!row) return { skin_type: null, sensitive: false, acne_prone: false, pregnant: false, concerns: [], set: false };
  return {
    skin_type: row.skin_type, sensitive: !!row.sensitive, acne_prone: !!row.acne_prone,
    pregnant: !!row.pregnant, concerns: JSON.parse(row.concerns), set: true, updated_at: row.updated_at,
  };
}

// The shape the Python analyzer expects
export const analyzerProfile = (p) => ({
  skin_type: p.skin_type, sensitive: p.sensitive, acne_prone: p.acne_prone, pregnant: p.pregnant, concerns: p.concerns,
});

router.get("/", auth, (req, res) => res.json(getProfile(req.user.id)));

router.put("/", auth, wrap(async (req, res) => {
  const b = req.body || {};
  const skinType = b.skin_type === null || b.skin_type === "" ? null : String(b.skin_type);
  if (skinType !== null && !TYPES.includes(skinType)) throw new HttpError(400, "Unknown skin type.");
  const concerns = Array.isArray(b.concerns) ? [...new Set(b.concerns.filter((c) => CONCERNS.includes(c)))] : [];
  run(
    `INSERT INTO profiles (user_id, skin_type, sensitive, acne_prone, pregnant, concerns, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET skin_type = excluded.skin_type, sensitive = excluded.sensitive,
       acne_prone = excluded.acne_prone, pregnant = excluded.pregnant, concerns = excluded.concerns, updated_at = excluded.updated_at`,
    req.user.id, skinType, b.sensitive ? 1 : 0, b.acne_prone ? 1 : 0, b.pregnant ? 1 : 0, JSON.stringify(concerns)
  );
  res.json(getProfile(req.user.id));
}));

export default router;
