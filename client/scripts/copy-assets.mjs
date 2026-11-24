// Copies the in-browser AI files from node_modules into public/ so the app works
// fully offline (no CDN): face landmark models (face-api.js) and text reading (Tesseract.js).
// Runs automatically before `npm run dev` and `npm run build`. The copies are git-ignored.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nm = (...p) => path.join(root, "node_modules", ...p);
const pub = (...p) => path.join(root, "public", ...p);

const jobs = [
  ...["tiny_face_detector_model", "face_landmark_68_model"].flatMap((m) => [
    [nm("@vladmandic/face-api/model", `${m}-weights_manifest.json`), pub("models", `${m}-weights_manifest.json`)],
    [nm("@vladmandic/face-api/model", `${m}.bin`), pub("models", `${m}.bin`)],
  ]),
  [nm("tesseract.js/dist/worker.min.js"), pub("tesseract", "worker.min.js")],
  ...["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"]
    .map((f) => [nm("tesseract.js-core", f), pub("tesseract", "core", f)]),
  [nm("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"), pub("tesseract", "lang", "eng.traineddata.gz")],
];

let copied = 0;
for (const [from, to] of jobs) {
  if (!fs.existsSync(from)) { console.error(`Missing ${from}. Run npm install first.`); process.exit(1); }
  if (fs.existsSync(to) && fs.statSync(to).size === fs.statSync(from).size) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  copied++;
}
console.log(copied ? `SkinScan: copied ${copied} AI asset files to public/` : "SkinScan: AI assets ready");
