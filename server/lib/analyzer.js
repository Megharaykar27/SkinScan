// Talks to the Python analysis engine (analyzer/app.py).
import { HttpError } from "./http.js";

const BASE = (process.env.ANALYZER_URL || "http://127.0.0.1:8001").replace(/\/$/, "");

async function call(path, init, timeoutMs = 30_000) {
  let res;
  try {
    res = await fetch(BASE + path, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    throw new HttpError(503, "The skin analysis engine isn't running. Start it with `npm run dev` from the project folder.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // 422 = a problem with the photo the user can fix ("No face found")
    throw new HttpError(res.status === 422 ? 422 : 502, typeof body.detail === "string" ? body.detail : "The analysis engine had a problem.");
  }
  return body;
}

export async function analyzeFace(jpeg, { landmarks, width, height } = {}) {
  const fd = new FormData();
  fd.append("image", new Blob([jpeg], { type: "image/jpeg" }), "face.jpg");
  if (landmarks) {
    fd.append("landmarks", JSON.stringify(landmarks));
    fd.append("width", String(width));
    fd.append("height", String(height));
  }
  return call("/analyze", { method: "POST", body: fd });
}

const json = (body) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const analyzeLabel = (text, profile) => call("/ingredients/analyze", json({ text, profile }));
export const checkProducts = (products, profile) => call("/ingredients/check", json({ products, profile }));

export async function analyzerUp() {
  try {
    await call("/health", {}, 2500);
    return true;
  } catch {
    return false;
  }
}
