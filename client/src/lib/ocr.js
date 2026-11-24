// Reads text from a label photo in the browser with Tesseract.js. All files are served
// locally from /tesseract (copied by scripts/copy-assets.mjs), so no CDN is needed.
let workerPromise = null;

async function getWorker(onProgress) {
  workerPromise ||= (async () => {
    const { createWorker } = await import("tesseract.js");
    return createWorker("eng", 1, {
      workerPath: "/tesseract/worker.min.js",
      corePath: "/tesseract/core",
      langPath: "/tesseract/lang",
      gzip: true,
      logger: (m) => window.dispatchEvent(new CustomEvent("ocr:progress", { detail: m })),
    });
  })().catch((e) => { workerPromise = null; throw e; });
  const onEvt = (e) => onProgress?.(e.detail);
  window.addEventListener("ocr:progress", onEvt);
  try {
    return await workerPromise;
  } finally {
    window.removeEventListener("ocr:progress", onEvt);
  }
}

// Grey, high-contrast, at least ~1800 px wide: Tesseract reads small print much better
async function preprocess(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(2.2, Math.max(1, 1800 / bmp.width));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  const ctx = c.getContext("2d");
  ctx.filter = "grayscale(1) contrast(1.35)";
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

export async function readText(file, onProgress) {
  const worker = await getWorker(onProgress);
  const onEvt = (e) => onProgress?.(e.detail);
  window.addEventListener("ocr:progress", onEvt);
  try {
    const { data } = await worker.recognize(await preprocess(file));
    return { text: data.text || "", confidence: Math.round(data.confidence || 0) };
  } finally {
    window.removeEventListener("ocr:progress", onEvt);
  }
}
