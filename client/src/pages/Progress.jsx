import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, LineChart as LineIcon, Minus, ScanFace, Trash2 } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import toast from "react-hot-toast";
import API, { errorMessage, img } from "../lib/api";
import { METRICS, fmtDate } from "../lib/meta";
import { Empty, PageTitle } from "../components/ui";

// For measures, lower is better; show green when they go down
function Delta({ v, invert = false }) {
  if (v === null || v === undefined || Math.abs(v) < 1) return <span className="inline-flex items-center gap-1 text-ink-faint"><Minus size={14} />same</span>;
  const better = invert ? v > 0 : v < 0;
  const Icon = v > 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`inline-flex items-center gap-0.5 font-bold ${better ? "text-mint-600" : "text-rose-500"}`}><Icon size={15} />{Math.abs(Math.round(v))}</span>;
}

export default function Progress() {
  const [data, setData] = useState(null);
  const [shown, setShown] = useState(["skin_score"]);
  const [pick, setPick] = useState([]);

  const load = () => API.get("/scans/progress").then((r) => {
    setData(r.data);
    const s = r.data.scans;
    if (s.length >= 2) setPick([s[0].id, s.at(-1).id]);
  }).catch((e) => toast.error(errorMessage(e)));
  useEffect(() => { load(); }, []);

  const chart = useMemo(() => (data?.scans || []).map((s) => ({ date: fmtDate(s.created_at), skin_score: Math.round(s.skin_score), ...Object.fromEntries(Object.entries(s.overall).map(([k, v]) => [k, Math.round(v)])) })), [data]);
  if (!data) return <div className="space-y-4"><div className="skeleton h-12 w-72" /><div className="skeleton h-80" /></div>;
  if (!data.scans.length) return (
    <>
      <PageTitle eyebrow="Progress" title="Watch your skin change" />
      <Empty icon={LineIcon} title="No scans yet" text="Take your first scan, then rescan every couple of weeks in the same light to see real progress.">
        <Link to="/scan" className="btn-primary"><ScanFace size={17} /> Take my first scan</Link>
      </Empty>
    </>
  );

  const byId = Object.fromEntries(data.scans.map((s) => [s.id, s]));
  const [a, b] = pick.map((id) => byId[id]);
  const toggle = (k) => setShown((xs) => (xs.includes(k) ? xs.filter((x) => x !== k) : [...xs, k]));
  const choose = (id) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)));
  const remove = async (id) => {
    if (!window.confirm("Delete this scan and its photo?")) return;
    await API.delete(`/scans/${id}`);
    setPick((p) => p.filter((x) => x !== id));
    load();
  };

  return (
    <>
      <PageTitle eyebrow="Progress" title={<>Your skin, <span className="gradient-text italic">over time</span></>}
        sub={data.scans.length > 1 ? `${data.scans.length} scans since ${fmtDate(data.scans[0].created_at)}.` : "One scan so far. Rescan in a week or two to start your trend."}>
        {data.score_change !== null && (
          <div className="card px-5 py-3 text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-ink-faint">Skin score change</p>
            <p className="font-display text-3xl font-semibold"><Delta v={data.score_change} invert /></p>
          </div>
        )}
      </PageTitle>

      <div className="card p-5">
        <div className="mb-4 flex flex-wrap gap-2">
          <button onClick={() => toggle("skin_score")} className={`chip ${shown.includes("skin_score") ? "chip-on" : ""}`}>Skin score</button>
          {METRICS.map((m) => <button key={m.key} onClick={() => toggle(m.key)} className={`chip ${shown.includes(m.key) ? "chip-on" : ""}`}><span className="h-2 w-2 rounded-full" style={{ background: m.color }} />{m.label}</button>)}
        </div>
        <div className="h-72">
          <ResponsiveContainer>
            <LineChart data={chart} margin={{ left: -18, right: 12, top: 8 }}>
              <CartesianGrid stroke="#F3ECE7" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: "#A39BA8", fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fill: "#A39BA8", fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 16, border: "1px solid #F3ECE7", boxShadow: "0 10px 30px -10px rgba(0,0,0,.15)" }} />
              {shown.includes("skin_score") && <Line type="monotone" dataKey="skin_score" name="Skin score" stroke="#2A2230" strokeWidth={3} dot={{ r: 5, fill: "#2A2230" }} animationDuration={900} />}
              {METRICS.filter((m) => shown.includes(m.key)).map((m) => <Line key={m.key} type="monotone" dataKey={m.key} name={m.label} stroke={m.color} strokeWidth={2.5} dot={{ r: 4 }} animationDuration={900} />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-ink-faint">Skin score: higher is better. Individual measures: lower is better. Same light and spot each time makes this fair.</p>
      </div>

      {a && b && (
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="card mt-8 p-5">
          <p className="label">Compare</p>
          <div className="grid gap-5 md:grid-cols-[1fr_1fr_1.1fr]">
            {[a, b].map((s) => (
              <Link key={s.id} to={`/scans/${s.id}`} className="overflow-hidden rounded-3xl bg-white shadow-soft">
                <img src={img(s.photo)} alt="" className="aspect-[3/4] w-full object-cover" />
                <p className="flex items-center justify-between px-4 py-3"><span className="text-sm text-ink-soft">{fmtDate(s.created_at)}</span><span className="font-display text-2xl font-semibold">{Math.round(s.skin_score)}</span></p>
              </Link>
            ))}
            <div className="space-y-2">
              {METRICS.map((m) => (
                <div key={m.key} className="flex items-center justify-between rounded-2xl bg-white/80 px-4 py-3 text-sm">
                  <span className="flex items-center gap-2 font-semibold"><span className="h-2 w-2 rounded-full" style={{ background: m.color }} />{m.label}</span>
                  <span className="flex items-center gap-3 tabular-nums text-ink-soft">
                    {a.overall[m.key] === undefined || b.overall[m.key] === undefined ? "—" : <>{Math.round(a.overall[m.key])} → {Math.round(b.overall[m.key])} <Delta v={b.overall[m.key] - a.overall[m.key]} /></>}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between rounded-2xl bg-ink px-4 py-3 text-sm text-white">
                <span className="font-semibold">Skin score</span>
                <span className="tabular-nums">{Math.round(a.skin_score)} → {Math.round(b.skin_score)}</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      <div className="mt-8">
        <p className="label">All scans {data.scans.length > 2 && <span className="normal-case tracking-normal">(pick any two to compare)</span>}</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {[...data.scans].reverse().map((s) => (
            <div key={s.id} className={`group relative overflow-hidden rounded-3xl bg-white shadow-soft ring-2 transition ${pick.includes(s.id) ? "ring-peach-400" : "ring-transparent"}`}>
              <button onClick={() => choose(s.id)} className="block w-full text-left" aria-label={`Select scan from ${fmtDate(s.created_at)}`}>
                <img src={img(s.photo)} alt="" className="aspect-square w-full object-cover" />
                <p className="flex items-center justify-between px-3 py-2 text-sm"><span className="font-display text-lg font-semibold">{Math.round(s.skin_score)}</span><span className="text-xs text-ink-faint">{fmtDate(s.created_at)}</span></p>
              </button>
              <button onClick={() => remove(s.id)} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-ink-soft opacity-0 shadow transition hover:text-rose-500 group-hover:opacity-100" aria-label="Delete scan"><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
