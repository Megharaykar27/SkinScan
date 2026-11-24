import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Camera, FlaskConical, HeartHandshake, LineChart, Lock, ScanFace, ShieldCheck, Sparkles } from "lucide-react";
import { rise, stagger } from "../components/ui";
import { useApp } from "../lib/app";

// Hero illustration: an abstract face being scanned, with zone readings popping in
function FaceVisual() {
  const chips = [
    { t: "Forehead", v: "Clear", x: "62%", y: "16%", c: "bg-mint-100 text-mint-600", d: 0.9 },
    { t: "T-zone", v: "Shine", x: "-6%", y: "38%", c: "bg-butter-100 text-[#9A7414]", d: 1.3 },
    { t: "Cheeks", v: "Mild redness", x: "58%", y: "58%", c: "bg-peach-100 text-peach-600", d: 1.7 },
  ];
  return (
    <div className="relative mx-auto aspect-[4/5] w-full max-w-[420px]">
      <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }}
        className="card absolute inset-0 overflow-hidden rounded-[40px] bg-gradient-to-br from-white/90 via-peach-100/70 to-mint-100/70">
        <svg viewBox="0 0 200 250" className="absolute inset-0 h-full w-full p-10">
          <defs>
            <radialGradient id="cheek" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#F7A587" stopOpacity=".55" /><stop offset="1" stopColor="#F7A587" stopOpacity="0" /></radialGradient>
            <radialGradient id="shine" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#F3CC6B" stopOpacity=".6" /><stop offset="1" stopColor="#F3CC6B" stopOpacity="0" /></radialGradient>
          </defs>
          <motion.path d="M100 18 C150 18 170 60 168 112 C166 168 138 222 100 228 C62 222 34 168 32 112 C30 60 50 18 100 18 Z"
            fill="#FFF6F1" stroke="#E7DDD6" strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4 }} />
          <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1, duration: 0.8 }}>
            <ellipse cx="62" cy="150" rx="26" ry="18" fill="url(#cheek)" />
            <ellipse cx="138" cy="150" rx="26" ry="18" fill="url(#cheek)" />
            <ellipse cx="100" cy="62" rx="34" ry="14" fill="url(#shine)" />
            <ellipse cx="100" cy="128" rx="10" ry="20" fill="url(#shine)" />
          </motion.g>
          <g stroke="#6E6474" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity=".75">
            <path d="M64 98 q12 -8 24 0" /><path d="M112 98 q12 -8 24 0" />
            <path d="M98 110 q-6 26 4 34" /><path d="M82 178 q18 12 36 0" />
          </g>
          {[[100, 60], [62, 150], [138, 150], [100, 130], [100, 196]].map(([x, y], i) => (
            <motion.circle key={i} cx={x} cy={y} r="3.2" fill="#2A2230" initial={{ scale: 0 }} animate={{ scale: [0, 1.4, 1] }} transition={{ delay: 0.8 + i * 0.12 }} />
          ))}
        </svg>
        <div className="absolute inset-x-6 h-16 animate-scan bg-gradient-to-b from-transparent via-mint-300/40 to-transparent">
          <div className="absolute inset-x-0 top-1/2 h-px bg-mint-500/70" />
        </div>
      </motion.div>
      {chips.map((c) => (
        <motion.div key={c.t} initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: c.d, type: "spring", stiffness: 200 }}
          style={{ left: c.x, top: c.y }} className="card-solid absolute rounded-2xl px-3.5 py-2 text-sm shadow-lift">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint">{c.t}</p>
          <p className={`mt-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${c.c}`}>{c.v}</p>
        </motion.div>
      ))}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.1 }}
        className="card-solid absolute -bottom-5 left-6 flex items-center gap-3 rounded-2xl px-4 py-3 shadow-lift">
        <span className="font-display text-3xl font-semibold text-mint-600">84</span>
        <span className="text-xs font-semibold leading-tight text-ink-soft">Skin score<br />+6 in 4 weeks</span>
      </motion.div>
    </div>
  );
}

const FEATURES = [
  { icon: ScanFace, title: "Skin map from a selfie", text: "Computer vision checks five zones for redness, shine, dark spots, texture and blemishes, and shows a heatmap right on your photo.", tint: "from-peach-200 to-peach-100" },
  { icon: FlaskConical, title: "Ingredient label check", text: "Snap the back of any bottle. Every ingredient is marked good, watch or avoid for your skin type, with the reason.", tint: "from-mint-200 to-mint-100" },
  { icon: Sparkles, title: "A routine that fits you", text: "Morning and night steps built from your scan, with real products ranked by how well their ingredients suit you.", tint: "from-lilac-300 to-lilac-100" },
  { icon: LineChart, title: "See your progress", text: "Rescan every couple of weeks. Charts and side-by-side photos show what's really changing.", tint: "from-butter-400/60 to-butter-100" },
];

const STACK = ["Python · FastAPI", "OpenCV + NumPy", "React + Vite", "face-api.js", "Tesseract.js", "Node · Express", "SQLite", "Open Beauty Facts"];

export default function Home() {
  const { user } = useApp();
  return (
    <div className="space-y-28">
      <section className="grid items-center gap-14 pt-4 lg:grid-cols-[1.1fr_1fr]">
        <motion.div initial="hidden" animate="show" variants={stagger}>
          <motion.span variants={rise} className="chip border-peach-200 bg-white text-peach-600"><Sparkles size={14} /> Skin analysis · Label scanner · Routine</motion.span>
          <motion.h1 variants={rise} className="mt-6 text-5xl font-semibold leading-[1.04] sm:text-6xl lg:text-7xl">
            Know your skin.<br /><span className="gradient-text italic">Love</span> your routine.
          </motion.h1>
          <motion.p variants={rise} className="mt-6 max-w-lg text-lg text-ink-soft">
            Take a selfie and SkinScan maps redness, shine, dark spots and texture across your face. Then scan any product label to see if it suits your skin.
          </motion.p>
          <motion.div variants={rise} className="mt-8 flex flex-wrap gap-3">
            <Link to={user ? "/scan" : "/register"} className="btn-primary px-7 py-3.5">Start your free scan <ArrowRight size={18} /></Link>
            <Link to={user ? "/labels" : "/login"} className="btn-soft px-6 py-3.5"><FlaskConical size={17} /> Check a label</Link>
          </motion.div>
          <motion.ul variants={rise} className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-soft">
            <li className="flex items-center gap-2"><Lock size={15} className="text-mint-500" /> Photos stay private</li>
            <li className="flex items-center gap-2"><ShieldCheck size={15} className="text-mint-500" /> Fair across skin tones</li>
            <li className="flex items-center gap-2"><Camera size={15} className="text-mint-500" /> Works with any camera</li>
          </motion.ul>
        </motion.div>
        <FaceVisual />
      </section>

      <section>
        <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: "-80px" }} variants={stagger} className="text-center">
          <motion.p variants={rise} className="eyebrow">What it does</motion.p>
          <motion.h2 variants={rise} className="mt-3 text-4xl font-semibold sm:text-5xl">Everything your skin is telling you</motion.h2>
        </motion.div>
        <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: "-60px" }} variants={stagger} className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <motion.div key={f.title} variants={rise} whileHover={{ y: -6 }} className="card p-6">
              <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${f.tint}`}><f.icon size={22} /></span>
              <h3 className="mt-5 text-xl font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{f.text}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <section className="card grid gap-10 p-8 sm:p-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow">How it works</p>
          <h2 className="mt-3 text-4xl font-semibold">Real computer vision, explained simply</h2>
          <p className="mt-4 text-ink-soft">No black box. SkinScan measures each zone against <em>your own</em> skin, not against a "perfect" skin tone, so results stay fair for every complexion.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {STACK.map((s) => <span key={s} className="chip bg-white">{s}</span>)}
          </div>
        </div>
        <ol className="space-y-4">
          {[
            ["Find the face", "68 face points are found in your browser, so the five zones line up exactly with your forehead, nose, cheeks and chin."],
            ["Measure each zone", "OpenCV looks at colour, brightness and fine detail to score redness, shine, dark spots, texture and blemishes from 0 to 100."],
            ["Turn it into a plan", "Your scores and your answers build an AM/PM routine, and every suggested product's ingredients are checked for your skin."],
          ].map(([t, d], i) => (
            <motion.li key={t} initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.12 }}
              className="flex gap-4 rounded-3xl bg-white/80 p-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-ink font-display text-lg text-white">{i + 1}</span>
              <div><p className="font-semibold">{t}</p><p className="mt-1 text-sm text-ink-soft">{d}</p></div>
            </motion.li>
          ))}
        </ol>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="card p-8">
          <Lock className="text-mint-500" />
          <h3 className="mt-4 text-2xl font-semibold">Your photos, your control</h3>
          <p className="mt-2 text-ink-soft">Photos are stored only on your own server, with location data removed. Delete any scan, or your whole account and every photo, in one click.</p>
        </div>
        <div className="card p-8">
          <HeartHandshake className="text-peach-500" />
          <h3 className="mt-4 text-2xl font-semibold">A skincare helper, not a doctor</h3>
          <p className="mt-2 text-ink-soft">SkinScan gives cosmetic estimates from a photo and general skincare guidance. It never diagnoses, and it tells you when it's worth seeing a dermatologist.</p>
        </div>
      </section>

      <section className="relative overflow-hidden rounded-[40px] bg-ink px-8 py-16 text-center text-white sm:px-16">
        <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-peach-400/30 blur-3xl" />
        <div className="absolute -bottom-24 -right-10 h-72 w-72 rounded-full bg-mint-400/30 blur-3xl" />
        <h2 className="relative text-4xl font-semibold sm:text-5xl">Your first scan takes 30 seconds</h2>
        <p className="relative mx-auto mt-4 max-w-md text-white/70">Good light, no filters, and you're done. Free, and no key or payment needed.</p>
        <Link to={user ? "/scan" : "/register"} className="btn relative mt-8 bg-white px-8 py-3.5 text-ink hover:bg-pearl-100">Scan my skin <ArrowRight size={18} /></Link>
      </section>

      <footer className="pb-4 text-center text-sm text-ink-faint">
        SkinScan gives cosmetic estimates, not medical advice. Built by Megha Raykar.
      </footer>
    </div>
  );
}
