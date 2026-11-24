import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Check, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import API, { errorMessage } from "../lib/api";
import { useApp } from "../lib/app";
import { CONCERNS, SKIN_TYPES } from "../lib/meta";
import { PageTitle, Spinner } from "../components/ui";

function Toggle({ on, onChange, title, text }) {
  return (
    <button type="button" onClick={() => onChange(!on)} aria-pressed={on}
      className={`flex w-full items-center justify-between gap-4 rounded-3xl border p-4 text-left transition ${on ? "border-ink bg-white" : "border-pearl-300 bg-white/60 hover:bg-white"}`}>
      <span><span className="block font-semibold">{title}</span><span className="text-sm text-ink-soft">{text}</span></span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-mint-500" : "bg-pearl-300"}`}>
        <motion.span layout className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow ${on ? "right-1" : "left-1"}`} />
      </span>
    </button>
  );
}

export default function Profile() {
  const [p, setP] = useState(null);
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const welcome = params.get("welcome");
  const { user, logout } = useApp();
  const nav = useNavigate();

  useEffect(() => { API.get("/profile").then((r) => setP(r.data)).catch((e) => toast.error(errorMessage(e))); }, []);

  const save = async () => {
    setBusy(true);
    try {
      const { data } = await API.put("/profile", p);
      setP(data);
      toast.success("Saved. Your advice is now personalised.");
      if (welcome) nav("/scan");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("Delete your account, every scan and every photo? This can't be undone.")) return;
    try {
      await API.delete("/auth/me");
      logout();
      toast.success("Your account and photos were deleted.");
      nav("/");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (!p) return <div className="space-y-4"><div className="skeleton h-12 w-72" /><div className="skeleton h-80" /></div>;
  const toggleConcern = (k) => setP({ ...p, concerns: p.concerns.includes(k) ? p.concerns.filter((c) => c !== k) : [...p.concerns, k] });

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle eyebrow={welcome ? "One quick step" : "My skin"} title={welcome ? `Hi ${user.name.split(" ")[0]}, tell us about your skin` : "Your skin profile"}
        sub="Your answers decide which ingredients are flagged on labels and which steps go in your routine. You can change them any time." />

      <div className="space-y-8">
        <section className="card p-6">
          <p className="label">My skin type</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {SKIN_TYPES.map((t) => (
              <button key={t.key} onClick={() => setP({ ...p, skin_type: t.key })}
                className={`rounded-3xl border p-4 text-left transition ${p.skin_type === t.key ? "border-ink bg-white shadow-soft" : "border-pearl-300 bg-white/60 hover:bg-white"}`}>
                <span className="flex items-center justify-between font-semibold">{t.label}{p.skin_type === t.key && <Check size={18} className="text-mint-500" />}</span>
                <span className="text-sm text-ink-soft">{t.hint}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setP({ ...p, skin_type: null })} className={`chip mt-3 ${p.skin_type === null ? "chip-on" : ""}`}>Not sure: use my scan to guess</button>
        </section>

        <section className="card p-6">
          <p className="label">What I'd like to improve</p>
          <div className="flex flex-wrap gap-2">
            {CONCERNS.map((c) => (
              <button key={c.key} onClick={() => toggleConcern(c.key)} className={`chip ${p.concerns.includes(c.key) ? "chip-on" : ""}`}>
                {p.concerns.includes(c.key) && <Check size={14} />}{c.label}
              </button>
            ))}
          </div>
        </section>

        <section className="card space-y-3 p-6">
          <p className="label">A bit more about me</p>
          <Toggle on={p.sensitive} onChange={(v) => setP({ ...p, sensitive: v })} title="My skin is sensitive" text="Stings, itches or goes red easily. We'll flag fragrance and keep actives gentle." />
          <Toggle on={p.acne_prone} onChange={(v) => setP({ ...p, acne_prone: v })} title="I get breakouts" text="We'll flag ingredients that may clog pores." />
          <Toggle on={p.pregnant} onChange={(v) => setP({ ...p, pregnant: v })} title="I'm pregnant or breastfeeding" text="We'll leave out retinoids and flag them on labels." />
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button onClick={remove} className="btn-ghost text-rose-500 hover:bg-rose-100 hover:text-rose-500"><Trash2 size={16} /> Delete my account</button>
          <button onClick={save} disabled={busy} className="btn-primary px-8">{busy ? <Spinner /> : welcome ? "Save and take my first scan" : "Save profile"}</button>
        </div>
      </div>
    </div>
  );
}
