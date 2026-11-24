// Drop a photo, choose a file, or take one with the camera
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, ImagePlus, RefreshCw, X } from "lucide-react";
import toast from "react-hot-toast";

function CameraModal({ onClose, onCapture, mode }) {
  const video = useRef(null);
  const [facing, setFacing] = useState(mode === "label" ? "environment" : "user");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream;
    setReady(false);
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } } })
      .then((s) => {
        stream = s;
        if (video.current) video.current.srcObject = s;
      })
      .catch(() => setError("Camera not available. Please allow camera access, or upload a photo instead."));
    if (!navigator.mediaDevices) setError("This browser can't open the camera. Please upload a photo instead.");
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [facing]);

  const snap = () => {
    const v = video.current;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (facing === "user") { ctx.translate(c.width, 0); ctx.scale(-1, 1); } // un-mirror the selfie
    ctx.drawImage(v, 0, 0);
    c.toBlob((b) => onCapture(new File([b], "camera.jpg", { type: "image/jpeg" })), "image/jpeg", 0.93);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-md">
      <motion.div initial={{ scale: 0.95, y: 10 }} animate={{ scale: 1, y: 0 }} className="card-solid w-full max-w-md overflow-hidden p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-display text-xl font-semibold">{mode === "label" ? "Photograph the label" : "Take a selfie"}</p>
          <button onClick={onClose} aria-label="Close camera" className="btn-ghost p-2"><X size={20} /></button>
        </div>
        {error ? (
          <p className="rounded-2xl bg-pearl-100 p-6 text-center text-sm text-ink-soft">{error}</p>
        ) : (
          <div className="relative overflow-hidden rounded-3xl bg-ink">
            <video ref={video} autoPlay playsInline muted onLoadedData={() => setReady(true)}
              className={`aspect-[3/4] w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`} />
            {mode === "label" ? (
              <div className="pointer-events-none absolute inset-[10%] rounded-2xl border-2 border-dashed border-white/60" />
            ) : (
              <div className="pointer-events-none absolute inset-x-[20%] inset-y-[12%] rounded-[50%] border-2 border-dashed border-white/70" />
            )}
          </div>
        )}
        <p className="mt-3 text-center text-xs text-ink-soft">
          {mode === "label" ? "Fill the box with the ingredients list. Hold steady, avoid glare." : "Face a window or lamp, no filters, hair off your face, fit your face in the oval."}
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <button onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} className="btn-soft px-4" aria-label="Switch camera">
            <RefreshCw size={16} />
          </button>
          <button onClick={snap} disabled={!!error || !ready} className="btn-primary px-8">
            <Camera size={16} /> Capture
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function PhotoPicker({ value, onChange, label, hint, mode = "selfie", aspect = "aspect-[3/4]", children }) {
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const [cam, setCam] = useState(false);

  const take = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image file");
    if (file.size > 10 * 1024 * 1024) return toast.error("That image is too big (max 10 MB)");
    onChange(file);
  };

  return (
    <>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]); }}
        className={`group relative ${aspect} w-full overflow-hidden rounded-[26px] border-2 border-dashed transition ${drag ? "border-peach-400 bg-peach-100/60" : value ? "border-transparent" : "border-pearl-300 bg-white/60 hover:border-peach-300"}`}
      >
        {value ? (
          <>
            <img src={value.url} alt={label} className="h-full w-full object-cover" />
            {children}
            <button onClick={() => onChange(null)} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 shadow-soft" aria-label="Remove photo">
              <X size={16} />
            </button>
          </>
        ) : (
          <button onClick={() => input.current.click()} className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
            <motion.span whileHover={{ scale: 1.08, rotate: -4 }} className="grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-peach-200 to-mint-200 text-ink">
              <ImagePlus size={26} />
            </motion.span>
            <span className="font-display text-xl font-semibold">{label}</span>
            <span className="max-w-[15rem] text-sm text-ink-soft">{hint}</span>
          </button>
        )}
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { take(e.target.files[0]); e.target.value = ""; }} />
      </div>
      {!value && (
        <button onClick={() => setCam(true)} className="btn-soft mt-3 w-full py-2.5">
          <Camera size={16} /> Use camera
        </button>
      )}
      <AnimatePresence>
        {cam && <CameraModal mode={mode} onClose={() => setCam(false)} onCapture={(f) => { setCam(false); take(f); }} />}
      </AnimatePresence>
    </>
  );
}

export const asPhoto = (file) => (file ? { file, url: URL.createObjectURL(file) } : null);
