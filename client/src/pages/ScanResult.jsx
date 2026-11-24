import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowRight, Ban, CheckCircle2, ChevronDown, Clock, Home, Info, Layers, RotateCcw, Search, Sparkles, Stethoscope, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import API, { errorMessage, img } from "../lib/api";
import { LEVEL, METRIC, METRICS, ZONE_LABEL, ZONE_METRICS, fmtDate, levelOf } from "../lib/meta";
import { LevelBadge, MetricBar, ScoreRing, rise, stagger } from "../components/ui";

const TYPE_TEXT = { oily: "Oily", combination: "Combination", dry: "Possibly dry", normal: "Balanced" };

export function HeatmapViewer({ scan, metric, showZones = true, heat = 0.85 }) {
  const [w, h] = scan.image_size;
  return (
    <div className="relative overflow-hidden rounded-[26px] bg-pearl-200 shadow-soft" style={{ aspectRatio: `${w} / ${h}` }}>
      <img src={img(scan.photo)} alt="Your scan" className="absolute inset-0 h-full w-full object-cover" />
      <AnimatePresence>
        {metric && (
          <motion.img key={metric} src={img(scan.heatmaps[metric])} alt={`${METRIC[metric].label} heatmap`}
            initial={{ opacity: 0 }} animate={{ opacity: heat }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}
            className="absolute inset-0 h-full w-full object-cover" />
        )}
      </AnimatePresence>
      {showZones && metric === "dark_circles" && scan.under_eyes && (
        <svg viewBox={`0 0 ${w} ${h}`} className="pointer-events-none absolute inset-0 h-full w-full">
          {scan.under_eyes.polygons.map((poly, i) => (
            <polygon key={i} points={poly.map((p) => p.join(",")).join(" ")} fill="none" stroke="#5C6BC0"
              strokeWidth={Math.max(2, w / 280)} strokeDasharray={`${w / 90} ${w / 140}`} strokeLinejoin="round" />
          ))}
        </svg>
      )}
      {showZones && metric !== "dark_circles" && (
        <svg viewBox={`0 0 ${w} ${h}`} className="pointer-events-none absolute inset-0 h-full w-full">
          {Object.entries(scan.zones).map(([z, v], i) => {
            const s = metric ? v.scores[metric] : null;
            const stroke = s === null ? "#ffffff" : s < 25 ? "#73CDAE" : s < 50 ? "#F3CC6B" : s < 75 ? "#F7A587" : "#E05A76";
            return (
              <motion.polygon key={z} points={v.polygon.map((p) => p.join(",")).join(" ")} fill="none" stroke={stroke}
                strokeWidth={Math.max(2, w / 280)} strokeDasharray={`${w / 90} ${w / 140}`} strokeLinejoin="round"
                initial={{ opacity: 0 }} animate={{ opacity: 0.95 }} transition={{ delay: 0.2 + i * 0.08 }} />
            );
          })}
        </svg>
      )}
    </div>
  );
}

function Findings({ findings }) {
  return (
    <motion.div variants={rise} className="card p-5">
      <p className="label">What we found</p>
      <ul className="space-y-2.5">
        {findings.map((f) => (
          <li key={f.type} className="flex items-start gap-3 rounded-2xl bg-white/80 p-3.5">
            <span className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${LEVEL[f.level].cls}`}>{LEVEL[f.level].label}</span>
            <span className="text-sm leading-relaxed">{f.text}</span>
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

function RemedyCard({ r, open, onToggle }) {
  return (
    <div className={`overflow-hidden rounded-3xl border bg-white/85 transition ${open ? "border-ink shadow-soft" : "border-pearl-200"}`}>
      <button onClick={onToggle} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left" aria-expanded={open}>
        <span>
          <span className="block text-lg font-semibold">{r.title}</span>
          <span className="text-sm text-ink-soft">{r.best[0].name}{r.best[1] ? ` · ${r.best[1].name}` : ""}</span>
        </span>
        <span className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${LEVEL[r.finding.level].cls}`}>{LEVEL[r.finding.level].label}</span>
          <ChevronDown size={18} className={`text-ink-faint transition ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-5 border-t border-pearl-200 px-5 py-5 text-sm">
              <p className="text-ink-soft">{r.what}</p>
              <div>
                <p className="mb-2 flex items-center gap-2 font-semibold"><CheckCircle2 size={16} className="text-mint-500" /> Best ingredients</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {r.best.map((b) => <li key={b.name} className="rounded-2xl bg-mint-100/60 p-3"><b className="block text-ink">{b.name}</b><span className="text-ink-soft">{b.why}</span></li>)}
                </ul>
              </div>
              <div>
                <p className="mb-2 flex items-center gap-2 font-semibold"><Sparkles size={16} className="text-peach-500" /> How to use</p>
                <ul className="space-y-1.5 text-ink-soft">{r.how.map((x) => <li key={x} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-peach-400" />{x}</li>)}</ul>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-pearl-100 p-3"><p className="mb-1 flex items-center gap-2 font-semibold"><Clock size={15} /> When you'll see results</p><p className="text-ink-soft">{r.timeline}</p></div>
                <div className="rounded-2xl bg-pearl-100 p-3"><p className="mb-1 flex items-center gap-2 font-semibold"><Home size={15} /> Home care that helps</p><ul className="text-ink-soft">{r.home.map((x) => <li key={x}>{x}</li>)}</ul></div>
              </div>
              <div className="rounded-2xl bg-rose-100/70 p-3"><p className="mb-1 flex items-center gap-2 font-semibold text-rose-500"><Ban size={15} /> Skip these</p><ul className="text-ink-soft">{r.skip.map((x) => <li key={x}>{x}</li>)}</ul></div>
              <p className="flex gap-2 text-ink-soft"><Stethoscope size={16} className="mt-0.5 shrink-0 text-mint-600" />{r.doctor}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RemedyPlan({ remedies }) {
  const [open, setOpen] = useState(0);
  return (
    <motion.div variants={rise} className="card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="label mb-0">Your remedy plan</p>
        <Link to="/routine" className="text-sm font-semibold text-peach-600">See it as a daily routine <ArrowRight size={14} className="inline" /></Link>
      </div>
      <div className="space-y-3">{remedies.map((r, i) => <RemedyCard key={r.title} r={r} open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} />)}</div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-faint"><Search size={12} /> General skincare guidance from widely accepted dermatology advice, not a prescription.</p>
    </motion.div>
  );
}

export default function ScanResult() {
  const { id } = useParams();
  const [scan, setScan] = useState(null);
  const [metric, setMetric] = useState(null);
  const [zones, setZones] = useState(true);
  const [heat, setHeat] = useState(0.85);
  const nav = useNavigate();

  useEffect(() => {
    API.get(`/scans/${id}`).then((r) => {
      setScan(r.data);
      setMetric(r.data.concerns[0]?.metric || "redness");
    }).catch((e) => { toast.error(errorMessage(e)); nav("/scan"); });
  }, [id, nav]);

  const remove = async () => {
    if (!window.confirm("Delete this scan and its photo?")) return;
    await API.delete(`/scans/${id}`);
    toast.success("Scan deleted");
    nav("/progress");
  };

  if (!scan) return <div className="grid gap-6 lg:grid-cols-2"><div className="skeleton aspect-[3/4]" /><div className="skeleton h-96" /></div>;
  const q = scan.quality;

  return (
    <motion.div initial="hidden" animate="show" variants={stagger} className="space-y-8">
      <motion.div variants={rise} className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Scan · {fmtDate(scan.created_at)}</p>
          <h1 className="mt-2 text-4xl font-semibold sm:text-5xl">Your skin <span className="gradient-text italic">map</span></h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/scan" className="btn-soft"><RotateCcw size={16} /> New scan</Link>
          <Link to="/routine" className="btn-primary"><Sparkles size={16} /> My routine</Link>
        </div>
      </motion.div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,460px)_1fr]">
        <motion.div variants={rise} className="space-y-3 lg:sticky lg:top-24 lg:self-start">
          <HeatmapViewer scan={scan} metric={metric} showZones={zones} heat={heat} />
          <div className="card flex flex-wrap items-center gap-3 px-4 py-3">
            <button onClick={() => setZones(!zones)} className={`chip ${zones ? "chip-on" : ""}`}><Layers size={14} /> Zones</button>
            <label className="flex flex-1 items-center gap-3 text-sm text-ink-soft">
              Heatmap
              <input type="range" min="0" max="1" step="0.05" value={heat} onChange={(e) => setHeat(Number(e.target.value))} className="flex-1 accent-peach-500" aria-label="Heatmap strength" />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {METRICS.filter((m) => scan.heatmaps[m.key]).map((m) => (
              <button key={m.key} onClick={() => setMetric(m.key)} className={`chip ${metric === m.key ? "chip-on" : ""}`}>
                <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />{m.label}
              </button>
            ))}
          </div>
        </motion.div>

        <div className="space-y-6">
          <motion.div variants={rise} className="card flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-start">
            <ScoreRing value={scan.skin_score} />
            <div className="flex-1">
              <div className="flex flex-wrap gap-2">
                <span className="chip bg-white">Looks like: <b className="text-ink">{TYPE_TEXT[scan.skin_type_guess]}</b> skin</span>
                <span className="chip bg-white">{q.landmarks.startsWith("68") ? "68-point face map" : "5-point face map"}</span>
              </div>
              <p className="mt-4 leading-relaxed">{scan.summary}</p>
              <p className="mt-2 text-xs text-ink-faint">{scan.summary_by === "gemini" ? "Written by Gemini from your measured scores." : "Written by SkinScan from your measured scores."}</p>
            </div>
          </motion.div>

          {q.warnings.length > 0 && (
            <motion.div variants={rise} className="rounded-3xl border border-butter-400/50 bg-butter-100 p-5">
              <p className="flex items-center gap-2 font-semibold text-[#8A6610]"><AlertTriangle size={18} /> Photo check: results may be less accurate</p>
              <ul className="mt-2 list-disc space-y-1 pl-6 text-sm text-[#8A6610]">{q.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            </motion.div>
          )}

          <motion.div variants={rise} className="card p-5">
            <p className="label">What we measured <span className="normal-case tracking-normal">(higher = more visible · tap to see where)</span></p>
            <div className="grid gap-2">
              {METRICS.filter((m) => scan.overall[m.key] !== undefined).map((m, i) => (
                <MetricBar key={m.key} label={m.label} short={m.short} color={m.color} score={scan.overall[m.key]}
                  active={metric === m.key} onClick={() => setMetric(m.key)} delay={0.1 + i * 0.08} />
              ))}
            </div>
          </motion.div>

          <motion.div variants={rise} className="card overflow-x-auto p-5">
            <p className="label">Zone by zone</p>
            <table className="w-full min-w-[520px] text-sm">
              <thead><tr className="text-left text-xs text-ink-faint">
                <th className="pb-2 font-semibold">Zone</th>{ZONE_METRICS.map((m) => <th key={m.key} className="pb-2 text-center font-semibold">{m.label}</th>)}
              </tr></thead>
              <tbody>
                {Object.entries(scan.zones).map(([z, v]) => (
                  <tr key={z} className="border-t border-pearl-200">
                    <td className="py-2.5 font-semibold">{ZONE_LABEL[z]}</td>
                    {ZONE_METRICS.map((m) => {
                      const s = v.scores[m.key];
                      return <td key={m.key} className="py-2 text-center"><span className={`inline-block min-w-[3rem] rounded-full px-2 py-1 text-xs font-bold ${LEVEL[levelOf(s)].cls}`}>{Math.round(s)}</span></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </motion.div>

          {scan.findings?.length > 0 && <Findings findings={scan.findings} />}
          {scan.remedies?.length > 0 && <RemedyPlan remedies={scan.remedies} />}

          {!scan.remedies && scan.concerns.length > 0 && (
            <motion.div variants={rise} className="card p-5">
              <p className="label">What helps</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {scan.concerns.map((c) => (
                  <div key={c.metric} className="rounded-3xl bg-white/80 p-4">
                    <p className="flex items-center justify-between font-semibold">{METRIC[c.metric].label}<LevelBadge score={c.score} /></p>
                    <p className="mt-1 text-xs text-ink-faint">Most visible on your {ZONE_LABEL[c.worst_zone].toLowerCase()}</p>
                    <ul className="mt-3 space-y-2 text-sm text-ink-soft">
                      {(scan.tips[c.metric] || []).map((t) => <li key={t} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-peach-400" />{t}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
              <Link to="/routine" className="btn-peach mt-5 w-full">Build my routine from this scan <ArrowRight size={17} /></Link>
            </motion.div>
          )}

          <motion.div variants={rise} className="rounded-3xl border border-pearl-300 bg-white/70 p-5">
            <p className="flex items-center gap-2 font-semibold"><Stethoscope size={18} className="text-mint-600" /> When to see a dermatologist</p>
            <ul className="mt-3 space-y-2 text-sm text-ink-soft">
              {scan.dermatologist.map((n) => (
                <li key={n.text} className={`flex gap-2 ${n.level === "suggest" ? "font-semibold text-ink" : ""}`}><Info size={15} className="mt-0.5 shrink-0 text-mint-500" />{n.text}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-ink-faint">SkinScan gives cosmetic estimates from a photo, not a diagnosis. Confidence for this photo: {Math.round(q.confidence * 100)}%.</p>
          </motion.div>

          <button onClick={remove} className="btn-ghost text-sm text-rose-500 hover:bg-rose-100 hover:text-rose-500"><Trash2 size={15} /> Delete this scan</button>
        </div>
      </div>
    </motion.div>
  );
}
