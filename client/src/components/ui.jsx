import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { useEffect } from "react";
import { LEVEL, levelOf } from "../lib/meta";

export const rise = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } };
export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };

export const Spinner = ({ className = "" }) => (
  <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} />
);

export function PageTitle({ eyebrow, title, sub, children }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <motion.div initial="hidden" animate="show" variants={stagger}>
        {eyebrow && <motion.p variants={rise} className="eyebrow">{eyebrow}</motion.p>}
        <motion.h1 variants={rise} className="mt-2 text-4xl font-semibold leading-tight sm:text-5xl">{title}</motion.h1>
        {sub && <motion.p variants={rise} className="mt-3 max-w-xl text-ink-soft">{sub}</motion.p>}
      </motion.div>
      {children}
    </div>
  );
}

export const Empty = ({ icon: Icon, title, text, children }) => (
  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card flex flex-col items-center px-6 py-14 text-center">
    <span className="grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-peach-200 to-mint-200"><Icon size={26} /></span>
    <h3 className="mt-4 text-2xl font-semibold">{title}</h3>
    <p className="mt-2 max-w-sm text-ink-soft">{text}</p>
    {children && <div className="mt-6">{children}</div>}
  </motion.div>
);

// Animated number that counts up
function Count({ value }) {
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v));
  useEffect(() => { const c = animate(mv, value, { duration: 1.2, ease: "easeOut" }); return c.stop; }, [value, mv]);
  return <motion.span>{rounded}</motion.span>;
}

// Big ring for the overall score (higher = better)
export function ScoreRing({ value, size = 168, label = "Skin score", stroke = 12 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = value >= 80 ? "#45B08C" : value >= 65 ? "#F3CC6B" : value >= 50 ? "#EE8466" : "#E05A76";
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#F3ECE7" strokeWidth={stroke} fill="none" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }}
          transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <div className="absolute text-center">
        <p className="font-display text-5xl font-semibold leading-none" style={{ fontSize: size * 0.28 }}><Count value={value} /></p>
        <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-ink-faint">{label}</p>
      </div>
    </div>
  );
}

export const LevelBadge = ({ score, level }) => {
  const l = LEVEL[level || levelOf(score)];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${l.cls}`}>{l.label}</span>;
};

// Horizontal bar for one measure (higher = more visible)
export function MetricBar({ label, short, score, color, active, onClick, delay = 0 }) {
  return (
    <button onClick={onClick} className={`w-full rounded-2xl border p-3.5 text-left transition ${active ? "border-ink bg-white shadow-soft" : "border-transparent bg-white/50 hover:bg-white"}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{label}</span>
        <span className="flex items-center gap-2 text-sm"><span className="font-bold tabular-nums">{Math.round(score)}</span><LevelBadge score={score} /></span>
      </div>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-pearl-200">
        <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.max(2, score)}%` }}
          transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      {short && <p className="mt-1.5 text-xs text-ink-faint">{short}</p>}
    </button>
  );
}
