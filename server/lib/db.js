// SQLite database: one file (skinscan.db), created automatically.
// Uses Node's built-in SQLite (Node 22.13+), so there is nothing to compile on install.
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.env.DATABASE_FILE || path.join(here, "..", "skinscan.db");

export const db = new DatabaseSync(file);
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- What the user tells us about their skin (one row per user)
CREATE TABLE IF NOT EXISTS profiles (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  skin_type  TEXT,                       -- oily | dry | combination | normal | NULL (not sure)
  sensitive  INTEGER NOT NULL DEFAULT 0,
  acne_prone INTEGER NOT NULL DEFAULT 0,
  pregnant   INTEGER NOT NULL DEFAULT 0,
  concerns   TEXT NOT NULL DEFAULT '[]', -- JSON list
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Every selfie scan
CREATE TABLE IF NOT EXISTS scans (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  photo       TEXT NOT NULL,
  heatmaps    TEXT NOT NULL,             -- JSON {metric: file}
  result      TEXT NOT NULL,             -- JSON from the analyzer (without heatmaps)
  skin_score  REAL NOT NULL,
  summary     TEXT NOT NULL,
  summary_by  TEXT NOT NULL DEFAULT 'rules',
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS scans_user ON scans(user_id, created_at);

-- Every ingredient label check
CREATE TABLE IF NOT EXISTS labels (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  source      TEXT NOT NULL,             -- photo | text | product
  text        TEXT NOT NULL,
  result      TEXT NOT NULL,             -- JSON
  score       REAL,
  verdict     TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS labels_user ON labels(user_id, created_at);
`);

export const one = (sql, ...p) => db.prepare(sql).get(...p);
export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);
