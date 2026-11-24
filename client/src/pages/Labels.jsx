import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, ChevronDown, FlaskConical, Keyboard, Search, Sparkles, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import API, { errorMessage } from "../lib/api";
import { useApp } from "../lib/app";
import { VERDICT, fmtDate } from "../lib/meta";
import { readText } from "../lib/ocr";
import PhotoPicker, { asPhoto } from "../components/PhotoPicker";
import { PageTitle, ScoreRing, Spinner } from "../components/ui";

const TABS = [
  { key: "photo", label: "Photo of label", icon: Camera },
  { key: "text", label: "Type or paste", icon: Keyboard },
  { key: "product", label: "Find a product", icon: Search },
];
const EXAMPLE = "Ingredients: Aqua (Water), Niacinamide, Glycerin, Propanediol, Zinc PCA, Sodium Hyaluronate, Panthenol, Alcohol Denat., Parfum, Linalool, Phenoxyethanol, Ethylhexylglycerin.";

function IngredientRow({ it, i }) {
  const [open, setOpen] = useState(it.verdict === "avoid");
  const v = VERDICT[it.verdict];
  const detail = it.reasons.length || it.note || it.functions.length;
  return (
    <motion.li initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.025, 0.5) }}
      className={`rounded-2xl border bg-white/80 ${it.verdict === "avoid" ? "border-rose-400/40" : "border-pearl-200"}`}>
      <button onClick={() => setOpen(!open)} disabled={!detail} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="w-6 text-xs font-bold text-ink-faint tabular-nums">{it.position}</span>
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${v.dot}`} />
        <span className="flex-1">
          <span className="font-semibold">{it.name}</span>
          {it.matched && it.text.toLowerCase() !== it.name.toLowerCase() && <span className="ml-2 text-xs text-ink-faint">“{it.text}”</span>}
        </span>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${v.cls}`}>{v.label}</span>
        {detail ? <ChevronDown size={16} className={`text-ink-faint transition ${open ? "rotate-180" : ""}`} /> : <span className="w-4" />}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-1.5 border-t border-pearl-200 px-4 py-3 pl-14 text-sm">
              {it.reasons.map((r) => <p key={r} className={it.verdict === "avoid" ? "font-semibold text-rose-500" : it.verdict === "caution" ? "text-[#8A6610]" : "text-mint-600"}>{r}</p>)}
              {it.note && <p className="text-ink-soft">{it.note}</p>}
              {it.functions.length > 0 && <p className="text-xs text-ink-faint">Role: {it.functions.join(", ")}{it.comedogenic != null && ` · pore-clogging rating ${it.comedogenic}/5`}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

function Result({ r }) {
  const [filter, setFilter] = useState("all");
  const items = useMemo(() => r.items.filter((x) => filter === "all" || x.verdict === filter), [r, filter]);
  const c = r.summary.counts;
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="card flex flex-col items-center gap-6 p-6 sm:flex-row">
        <ScoreRing value={r.summary.score} size={150} label="Match" />
        <div className="flex-1">
          <p className="text-sm font-semibold text-ink-faint">{r.name}</p>
          <h3 className="mt-1 text-2xl font-semibold">{r.summary.headline}</h3>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {r.summary.fragrance_free && <span className="chip border-mint-200 bg-mint-100 text-mint-600">Fragrance-free</span>}
            {r.summary.highlights.length > 0 && <span className="chip bg-white"><Sparkles size={14} className="text-mint-500" /> Stars: {r.summary.highlights.join(", ")}</span>}
          </div>
          <p className="mt-3 text-xs text-ink-faint">Recognised {r.summary.matched} of {r.summary.found} ingredients{r.read_by === "gemini" ? " · label read by Gemini" : r.read_by === "ocr" ? " · label read in your browser" : ""}. Pore-clogging ratings come from older lab studies and are only a rough guide.</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {["all", "avoid", "caution", "good", "neutral", "unknown"].map((k) => (k === "all" || c[k]) ? (
          <button key={k} onClick={() => setFilter(k)} className={`chip ${filter === k ? "chip-on" : ""}`}>
            {k === "all" ? `All ${r.items.length}` : `${VERDICT[k].label} ${c[k]}`}
          </button>
        ) : null)}
      </div>
      <ul className="space-y-2">{items.map((it, i) => <IngredientRow key={`${it.position}-${it.name}`} it={it} i={i} />)}</ul>
    </motion.div>
  );
}

export default function Labels() {
  const { ai } = useApp();
  const [tab, setTab] = useState("photo");
  const [photo, setPhoto] = useState(null);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [ocr, setOcr] = useState(null); // {status, progress}
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [q, setQ] = useState("");
  const [found, setFound] = useState(null);

  const loadHistory = () => API.get("/labels").then((r) => setHistory(r.data)).catch(() => {});
  useEffect(() => { loadHistory(); }, []);

  const pickPhoto = async (file) => {
    setPhoto(asPhoto(file));
    setText("");
    if (!file) return;
    setOcr({ status: "Loading the text reader", progress: 0 });
    try {
      const { text: t } = await readText(file, (m) => setOcr({ status: m.status, progress: m.progress || 0 }));
      setText(t.trim());
      if (t.trim().length < 15) toast("We could barely read that. Try a closer, sharper photo, or edit the text below.", { icon: "🔍" });
    } catch {
      toast.error("The text reader couldn't start. You can type the ingredients instead.");
    } finally {
      setOcr(null);
    }
  };

  const check = async ({ source, text: t = text, label = name } = {}) => {
    setBusy(true);
    try {
      let data;
      if (source === "photo" && ai === "gemini" && photo) {
        const fd = new FormData();
        fd.append("image", photo.file);
        fd.append("text", t);
        fd.append("name", label);
        fd.append("source", "photo");
        ({ data } = await API.post("/labels", fd));
      } else {
        ({ data } = await API.post("/labels", { text: t, name: label, source }));
      }
      setResult(data);
      loadHistory();
      setTimeout(() => document.getElementById("label-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const search = async (e) => {
    e.preventDefault();
    setFound("loading");
    try {
      const { data } = await API.get("/routine/search", { params: { q } });
      setFound(data);
    } catch (err) {
      toast.error(errorMessage(err));
      setFound(null);
    }
  };

  const open = async (id) => {
    const { data } = await API.get(`/labels/${id}`);
    setResult(data);
    setTimeout(() => document.getElementById("label-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  };
  const remove = async (id) => {
    await API.delete(`/labels/${id}`);
    if (result?.id === id) setResult(null);
    loadHistory();
  };

  return (
    <>
      <PageTitle eyebrow="Label checker" title={<>Is this product <span className="gradient-text italic">right for you?</span></>}
        sub="Check the ingredients of any skincare product. Each one is marked for your skin type, with the reason." />
      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <div className="card p-6">
            <div className="mb-5 flex flex-wrap gap-2">
              {TABS.map((t) => (
                <button key={t.key} onClick={() => { if (t.key !== tab) { setTab(t.key); setText(""); setName(""); setPhoto(null); setFound(null); } }} className={`chip ${tab === t.key ? "chip-on" : ""}`}><t.icon size={15} /> {t.label}</button>
              ))}
            </div>

            {tab === "photo" && (
              <div className="grid gap-5 md:grid-cols-[260px_1fr]">
                <div>
                  <PhotoPicker value={photo} onChange={pickPhoto} mode="label" aspect="aspect-[4/5]" label="Add a label photo" hint="The ingredients list, close up and in focus" />
                </div>
                <div className="flex flex-col">
                  <label className="label" htmlFor="ocr-text">Text we read {ai === "gemini" && <span className="normal-case tracking-normal text-mint-600">(Gemini will re-read the photo too)</span>}</label>
                  {ocr ? (
                    <div className="flex flex-1 flex-col justify-center rounded-2xl bg-white/70 p-6">
                      <p className="flex items-center gap-2 text-sm font-semibold capitalize"><Spinner className="text-peach-500" /> {ocr.status}…</p>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-pearl-200"><motion.div className="h-full rounded-full bg-gradient-to-r from-peach-400 to-mint-400" animate={{ width: `${Math.round(ocr.progress * 100)}%` }} /></div>
                    </div>
                  ) : (
                    <textarea id="ocr-text" value={text} onChange={(e) => setText(e.target.value)} rows={8} className="input flex-1 font-mono text-sm"
                      placeholder="Add a photo and the ingredients will appear here. You can fix any mistakes before checking." />
                  )}
                  <input value={name} onChange={(e) => setName(e.target.value)} className="input mt-3" placeholder="Product name (optional)" />
                  <button onClick={() => check({ source: "photo" })} disabled={busy || !!ocr || (!text.trim() && !(ai === "gemini" && photo))} className="btn-peach mt-3">
                    {busy ? <Spinner /> : <><FlaskConical size={17} /> Check ingredients</>}
                  </button>
                </div>
              </div>
            )}

            {tab === "text" && (
              <div className="space-y-3">
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} className="input font-mono text-sm" placeholder="Paste the ingredients list, e.g. Aqua, Glycerin, Niacinamide…" aria-label="Ingredients" />
                <div className="flex flex-wrap gap-3">
                  <input value={name} onChange={(e) => setName(e.target.value)} className="input flex-1" placeholder="Product name (optional)" />
                  <button onClick={() => { setText(EXAMPLE); setName("Example serum"); }} className="btn-soft">Try an example</button>
                  <button onClick={() => check({ source: "text" })} disabled={busy || text.trim().length < 3} className="btn-peach">{busy ? <Spinner /> : <><FlaskConical size={17} /> Check</>}</button>
                </div>
              </div>
            )}

            {tab === "product" && (
              <div>
                <form onSubmit={search} className="flex gap-3">
                  <input value={q} onChange={(e) => setQ(e.target.value)} className="input flex-1" placeholder="e.g. CeraVe moisturising cream" aria-label="Product name" />
                  <button disabled={q.trim().length < 2 || found === "loading"} className="btn-primary">{found === "loading" ? <Spinner /> : <><Search size={16} /> Search</>}</button>
                </form>
                <p className="mt-2 text-xs text-ink-faint">Product data from Open Beauty Facts, a free open database.</p>
                {found && found !== "loading" && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {found.error && <p className="text-sm text-peach-600">{found.error}</p>}
                    {!found.error && !found.products.length && <p className="text-sm text-ink-soft">No products with an ingredient list found. Try another name, or type the ingredients.</p>}
                    {found.products.map((p) => (
                      <button key={p.id} onClick={() => check({ source: "product", text: "Ingredients: " + p.ingredients, label: [p.brand, p.name].filter(Boolean).join(" · ") })}
                        className="flex items-center gap-3 rounded-2xl bg-white/80 p-3 text-left transition hover:bg-white hover:shadow-soft">
                        {p.image ? <img src={p.image} alt="" className="h-14 w-14 rounded-xl object-contain" /> : <span className="grid h-14 w-14 place-items-center rounded-xl bg-pearl-200"><FlaskConical size={18} /></span>}
                        <span className="min-w-0"><span className="block truncate font-semibold">{p.name}</span><span className="text-sm text-ink-faint">{p.brand}</span></span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <div id="label-result" className="scroll-mt-24">{result && <Result r={result} />}</div>
        </div>

        <aside className="card h-fit p-5 lg:sticky lg:top-24">
          <p className="label">Checked before</p>
          {!history.length && <p className="text-sm text-ink-soft">Your label checks will be saved here.</p>}
          <ul className="space-y-2">
            {history.map((h) => (
              <li key={h.id} className="group flex items-center gap-2">
                <button onClick={() => open(h.id)} className={`flex flex-1 items-center gap-3 rounded-2xl p-2.5 text-left transition hover:bg-white ${result?.id === h.id ? "bg-white" : ""}`}>
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold ${VERDICT[h.verdict]?.cls}`}>{Math.round(h.score)}</span>
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold">{h.name}</span><span className="text-xs text-ink-faint">{fmtDate(h.created_at)}</span></span>
                </button>
                <button onClick={() => remove(h.id)} className="p-1 text-ink-faint opacity-0 transition hover:text-rose-500 group-hover:opacity-100" aria-label={`Delete ${h.name}`}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </>
  );
}
