// Browser-side face landmarks with face-api.js (TensorFlow.js), loaded only on the Scan page.
// We also normalise the photo here (max 1280 px, EXIF rotation applied by the browser,
// metadata dropped) so the landmarks match exactly the image we upload.
let faceapiPromise = null;

function loadFaceApi() {
  faceapiPromise ||= (async () => {
    const faceapi = await import("@vladmandic/face-api");
    await faceapi.tf.ready();
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
      faceapi.nets.faceLandmark68Net.loadFromUri("/models"),
    ]);
    return faceapi;
  })().catch((err) => {
    faceapiPromise = null;
    throw err;
  });
  return faceapiPromise;
}

export const warmUpFaceModel = () => loadFaceApi().catch(() => null);

export async function prepareImage(file, maxSide = 1280) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * s);
  canvas.height = Math.round(bitmap.height * s);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.92));
  return { canvas, blob, width: canvas.width, height: canvas.height };
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);

// Returns { landmarks: [[x,y]*68], box } or null if no face / model unavailable
export async function findLandmarks(canvas) {
  try {
    const faceapi = await withTimeout(loadFaceApi(), 20000);
    const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 });
    const det = await withTimeout(faceapi.detectSingleFace(canvas, opts).withFaceLandmarks(), 15000);
    if (!det) return null;
    const b = det.detection.box;
    return { landmarks: det.landmarks.positions.map((p) => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]), box: [b.x, b.y, b.width, b.height] };
  } catch (err) {
    console.warn("Face landmarks unavailable, the server will find the face instead:", err.message);
    return null;
  }
}
