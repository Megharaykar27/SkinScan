import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Droplets, ExternalLink, FlaskConical, Moon, ScanFace, ShieldCheck, Sparkles, Sun, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import API, { errorMessage } from "../lib/api";
import { CONCERNS, fmtDate } from "../lib/meta";
import { PageTitle, Spinner, rise, stagger } from "../components/ui";

const ICON = { cleanser: Droplets, serum: FlaskConical, treatment: Sparkles, moisturiser: Droplets, sunscreen: ShieldCheck, weekly: CalendarDays };
const CONCERN_LABEL = Object.fromEntries(CONCERNS.map((c) => [c.key, c.label]));

function Products({ step }) {
  const [state, setState] = useState(null);
  useEffect(() => {
    API.get("/routine/products", { params: { term: step.search, fallback: step.fallback, contains: (step.look_for || []).join(",") } })
      .then((r) => setState(r.data)).catch((e) => setState({ products: [], error: errorMessage(e) }));
  }, [step]);
  if (!state) return <div className="mt-4 grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-28" />)}</div>;
  if (state.error) return <p className="mt-4 rounded-2xl bg-peach-100 px-4 py-3 text-sm text-peach-600">{state.error}</p>;
  if (!state.products.length) return <p className="mt-4 text-sm text-ink-soft">No matching products found in the open database yet. Use the "look for" list above when you shop.</p>;
  return (
    <div className="mt-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {state.products.map((p, i) => (
          <motion.a key={p.id} href={p.url} target="_blank" rel="noreferrer" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="group flex gap-3 rounded-2xl border border-pearl-200 bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-soft">
            {p.image ? <img src={p.image} alt="" className="h-16 w-16 shrink-0 rounded-xl object-contain" /> : <span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-pearl-100"><FlaskConical size={18} /></span>}
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-sm font-semibold">{p.name}</span>
              <span className="block truncate text-xs text-ink-faint">{p.brand}</span>
              <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${p.check.score >= 85 ? "bg-mint-100 text-mint-600" : "bg-butter-100 text-[#8A6610]"}`}>{p.check.score}% match</span>
                {p.check.fragrance_free && <span className="rounded-full bg-mint-100 px-2 py-0.5 text-[11px] font-bold text-mint-600">No fragrance</span>}
              </span>
            </span>
            <ExternalLink size={14} className="shrink-0 text-ink-faint group-hover:text-ink" />
          </motion.a>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-faint">From {state.source}, ranked by how well each ingredient list suits your skin. Not sponsored.</p>
    </div>
  );
}

function Step({ s, i }) {
  const [open, setOpen] = useState(false);
  const Icon = ICON[s.type] || Sparkles;
  return (
    <motion.li variants={rise} className="relative pl-14">
      <span className="absolute left-0 top-0 grid h-10 w-10 place-items-center rounded-2xl bg-ink font-display text-white">{i + 1}</span>
      <div className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-ink-faint"><Icon size={14} /> {s.type}</p>
            <h3 className="mt-1 text-xl font-semibold">{s.title}</h3>
          </div>
          <button onClick={() => setOpen(!open)} className={`chip ${open ? "chip-on" : ""}`}>{open ? "Hide products" : "Show products"}</button>
        </div>
        <p className="mt-2 text-ink-soft">{s.why}</p>
        {s.how && <p className="mt-1 text-sm text-ink-faint">How: {s.how}</p>}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {s.look_for?.map((x) => <span key={x} className="rounded-full bg-mint-100 px-2.5 py-1 text-xs font-semibold text-mint-600">✓ {x}</span>)}
          {s.avoid?.map((x) => <span key={x} className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-500">✕ {x}</span>)}
        </div>
        <AnimatePresence>{open && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden"><Products step={s} /></motion.div>}</AnimatePresence>
      </div>
    </motion.li>
  );
}

export default function Routine() {
  const [r, setR] = useState(null);
  const [tab, setTab] = useState("am");
  useEffect(() => { API.get("/routine").then((x) => setR(x.data)).catch((e) => toast.error(errorMessage(e))); }, []);
  if (!r) return <div className="space-y-4"><div className="skeleton h-12 w-80" /><div className="skeleton h-72" /></div>;

  const steps = tab === "am" ? r.am : tab === "pm" ? r.pm : r.weekly;
  const nothingYet = !r.based_on.profile && !r.based_on.scan_date;
  return (
    <>
      <PageTitle eyebrow="Your routine" title={<>Simple steps, <span className="gradient-text italic">made for you</span></>}
        sub={`Built for ${r.skin_type} skin${r.sensitive ? " that's sensitive" : ""}${r.focus.length ? `, focusing on ${r.focus.map((f) => CONCERN_LABEL[f]?.toLowerCase()).join(", ")}` : ""}.`}>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link to="/profile" className="chip bg-white"><UserRound size={14} /> {r.based_on.profile ? "Edit my answers" : "Add my answers"}</Link>
          <Link to="/scan" className="chip bg-white"><ScanFace size={14} /> {r.based_on.scan_date ? `Scan from ${fmtDate(r.based_on.scan_date)}` : "Add a scan"}</Link>
        </div>
      </PageTitle>

      {nothingYet && (
        <div className="mb-6 rounded-3xl border border-peach-200 bg-peach-100 p-5 text-peach-600">
          This is a general routine. <Link to="/scan" className="font-semibold underline">Take a scan</Link> or <Link to="/profile" className="font-semibold underline">answer 3 questions</Link> to personalise it.
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="mb-6 flex flex-wrap gap-2">
            <button onClick={() => setTab("am")} className={`chip ${tab === "am" ? "chip-on" : ""}`}><Sun size={15} /> Morning · {r.am.length}</button>
            <button onClick={() => setTab("pm")} className={`chip ${tab === "pm" ? "chip-on" : ""}`}><Moon size={15} /> Night · {r.pm.length}</button>
            {r.weekly.length > 0 && <button onClick={() => setTab("weekly")} className={`chip ${tab === "weekly" ? "chip-on" : ""}`}><CalendarDays size={15} /> Weekly · {r.weekly.length}</button>}
          </div>
          <motion.ol key={tab} initial="hidden" animate="show" variants={stagger} className="relative space-y-4 before:absolute before:bottom-4 before:left-5 before:top-4 before:w-px before:bg-pearl-300">
            {steps.map((s, i) => <Step key={s.title} s={s} i={i} />)}
          </motion.ol>
        </div>
        <aside className="space-y-5">
          <div className="card p-5">
            <p className="label">Golden rules</p>
            <ul className="space-y-2.5 text-sm text-ink-soft">{r.rules.map((x) => <li key={x} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-peach-400" />{x}</li>)}</ul>
          </div>
          {r.tips.length > 0 && (
            <div className="card p-5">
              <p className="label">Everyday tips</p>
              <ul className="space-y-2.5 text-sm text-ink-soft">{r.tips.map((x) => <li key={x} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-mint-400" />{x}</li>)}</ul>
            </div>
          )}
          <p className="px-2 text-xs text-ink-faint">General skincare guidance, not medical advice. For prescription treatments, see a dermatologist.</p>
        </aside>
      </div>
    </>
  );
}
