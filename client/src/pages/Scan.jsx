import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowRight, CheckCircle2, Glasses, Lightbulb, ScanFace, SmilePlus, Sun, Wand2 } from "lucide-react";
import toast from "react-hot-toast";
import API, { errorMessage, img } from "../lib/api";
import { fmtDate } from "../lib/meta";
import { findLandmarks, prepareImage, warmUpFaceModel } from "../lib/face";
import PhotoPicker, { asPhoto } from "../components/PhotoPicker";
import { PageTitle, Spinner } from "../components/ui";

const STEPS = ["Lining up the five zones", "Measuring redness", "Looking for shine", "Checking dark spots", "Reading texture", "Writing your summary"];

function Analysing() {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((n) => Math.min(n + 1, STEPS.length - 1)), 700); return () => clearInterval(t); }, []);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-end bg-ink/20 p-4">
      <div className="absolute inset-x-0 h-24 animate-scan bg-gradient-to-b from-transparent via-mint-300/50 to-transparent">
        <div className="absolute inset-x-0 top-1/2 h-0.5 bg-mint-400 shadow-[0_0_20px_4px_rgba(115,205,174,.7)]" />
      </div>
      <div className="card-solid relative w-full rounded-2xl px-4 py-3">
        <AnimatePresence mode="wait">
          <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="flex items-center gap-2 text-sm font-semibold">
            <Spinner className="text-mint-500" /> {STEPS[i]}…
          </motion.p>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// 68 face points drawn over the photo (same "cover" crop as the image)
function Landmarks({ face, w, h }) {
  if (!face) return null;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full">
      {face.landmarks.map(([x, y], i) => (
        <motion.circle key={i} cx={x} cy={y} r={Math.max(2, w / 260)} fill="#fff" stroke="#45B08C" strokeWidth={Math.max(1, w / 600)}
          initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 0.95, scale: 1 }} transition={{ delay: i * 0.012 }} />
      ))}
    </svg>
  );
}

const TIPS = [
  { icon: Sun, t: "Face the light", d: "A window or lamp in front of you, not behind." },
  { icon: SmilePlus, t: "Bare, relaxed face", d: "No filters or beauty mode; makeup hides what we measure." },
  { icon: Glasses, t: "Clear the view", d: "Glasses off, hair away from your forehead." },
  { icon: Lightbulb, t: "Same setup each time", d: "Same spot and time of day makes progress fair." },
];

export default function Scan() {
  const [photo, setPhoto] = useState(null);
  const [prep, setPrep] = useState(null);
  const [face, setFace] = useState(undefined); // undefined = not checked, null = not found
  const [phase, setPhase] = useState("idle");
  const [recent, setRecent] = useState([]);
  const [problem, setProblem] = useState("");
  const nav = useNavigate();

  useEffect(() => {
    warmUpFaceModel();
    API.get("/scans").then((r) => setRecent(r.data.slice(0, 4))).catch(() => {});
  }, []);

  const pick = async (file) => {
    setPhoto(asPhoto(file));
    setProblem("");
    setFace(undefined);
    setPrep(null);
    if (!file) return setPhase("idle");
    setPhase("detecting");
    try {
      const p = await prepareImage(file);
      setPrep(p);
      setFace(await findLandmarks(p.canvas));
    } catch {
      toast.error("We couldn't open that image.");
      setPhoto(null);
    }
    setPhase("ready");
  };

  const analyse = async () => {
    setPhase("analysing");
    const fd = new FormData();
    fd.append("photo", prep.blob, "selfie.jpg");
    if (face) {
      fd.append("landmarks", JSON.stringify(face.landmarks));
      fd.append("width", prep.width);
      fd.append("height", prep.height);
    }
    try {
      const { data } = await API.post("/scans", fd);
      nav(`/scans/${data.id}`, { state: { fresh: true } });
    } catch (e) {
      if (e?.response?.status === 422) setProblem(errorMessage(e)); // a photo problem the user can fix
      else toast.error(errorMessage(e), { duration: 6000 });
      setPhase("ready");
    }
  };

  return (
    <>
      <PageTitle eyebrow="Skin scan" title={<>Let's look at your <span className="gradient-text italic">skin</span></>}
        sub="One clear selfie is all it takes. We'll map five zones of your face and explain what we see." />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,440px)_1fr]">
        <div>
          <PhotoPicker value={photo} onChange={pick} label="Add a selfie" hint="Front-facing, good light, no filters">
            {prep && phase !== "analysing" && <Landmarks face={face} w={prep.width} h={prep.height} />}
            <AnimatePresence>{phase === "analysing" && <Analysing />}</AnimatePresence>
          </PhotoPicker>
          {photo && (
            <div className="mt-4 space-y-3">
              <p className="flex items-center gap-2 text-sm text-ink-soft">
                {phase === "detecting" && <><Spinner className="text-peach-500" /> Finding your face…</>}
                {phase !== "detecting" && face && <><CheckCircle2 size={16} className="text-mint-500" /> Face found: 68 points mapped in your browser.</>}
                {phase !== "detecting" && face === null && <><ScanFace size={16} className="text-peach-500" /> We'll locate your face on the server.</>}
              </p>
              {problem && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} role="alert"
                  className="flex gap-3 rounded-2xl border border-peach-300 bg-peach-100 p-4 text-sm text-peach-600">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                  <span><b>This photo can't be measured.</b> {problem}</span>
                </motion.div>
              )}
              <button onClick={analyse} disabled={phase !== "ready" || !!problem} className="btn-peach w-full py-4 text-base">
                {phase === "analysing" ? <><Spinner /> Analysing…</> : <><Wand2 size={18} /> Analyse my skin</>}
              </button>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <p className="label">For the most accurate scan</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {TIPS.map((t) => (
                <div key={t.t} className="flex gap-3 rounded-2xl bg-white/70 p-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-peach-100 text-peach-600"><t.icon size={18} /></span>
                  <div><p className="font-semibold">{t.t}</p><p className="text-sm text-ink-soft">{t.d}</p></div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-ink-faint">Scores are cosmetic estimates from one photo, best used to follow changes over time. Not a medical diagnosis.</p>
          </div>
          {recent.length > 0 && (
            <div className="card p-6">
              <div className="mb-3 flex items-center justify-between"><p className="label mb-0">Recent scans</p><Link to="/progress" className="text-sm font-semibold text-peach-600">See progress <ArrowRight size={14} className="inline" /></Link></div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {recent.map((s) => (
                  <Link key={s.id} to={`/scans/${s.id}`} className="group overflow-hidden rounded-2xl bg-white shadow-soft">
                    <img src={img(s.photo)} alt="" className="aspect-square w-full object-cover transition group-hover:scale-105" />
                    <div className="flex items-center justify-between px-3 py-2 text-sm"><span className="font-display text-lg font-semibold">{Math.round(s.skin_score)}</span><span className="text-xs text-ink-faint">{fmtDate(s.created_at)}</span></div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
