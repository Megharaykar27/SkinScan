// SkinScan API — accounts, scans, label checks, routines and product suggestions.
// The heavy image work happens in the Python analyzer (../analyzer); this server calls it.
import "dotenv/config"; // must be first: Gemini reads the key on import
import express from "express";
import cors from "cors";
import helmet from "helmet";
import crypto from "node:crypto";
import { UPLOAD_DIR } from "./lib/storage.js";
import { analyzerUp } from "./lib/analyzer.js";
import { geminiOn } from "./ai/gemini.js";
import authRoutes from "./routes/auth.js";
import profileRoutes from "./routes/profile.js";
import scanRoutes from "./routes/scans.js";
import labelRoutes from "./routes/labels.js";
import routineRoutes from "./routes/routine.js";

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
  console.warn("JWT_SECRET not set in .env, so logins reset when the server restarts.");
}

const app = express();
app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } })); // lets the React app show photos
app.use(cors({ origin: (process.env.CLIENT_URL || "http://localhost:5175").split(",") }));
app.use(express.json({ limit: "200kb" }));
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "7d", fallthrough: false }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.get("/api/config", async (_req, res) => res.json({ ai: geminiOn ? "gemini" : "basic", analyzer: await analyzerUp() }));
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/scans", scanRoutes);
app.use("/api/labels", labelRoutes);
app.use("/api/routine", routineRoutes);

app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.originalUrl}` }));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  let status = err.status || 500;
  let message = err.message;
  if (err.code === "LIMIT_FILE_SIZE") { status = 400; message = "That image is too big (max 10 MB)."; }
  if (/unsupported image format|Input buffer/i.test(message)) { status = 400; message = "We couldn't read that image. Try a JPG or PNG."; }
  if (status >= 500 && status !== 502 && status !== 503) { console.error(err); message = "Something went wrong. Please try again."; }
  res.status(status).json({ message });
});

const PORT = process.env.PORT || 5003;
app.listen(PORT, () => console.log(`SkinScan API on http://localhost:${PORT} (writing: ${geminiOn ? "Gemini" : "built-in"})`));
