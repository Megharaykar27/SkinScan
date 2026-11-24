import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import toast from "react-hot-toast";
import API, { errorMessage } from "../lib/api";
import { useApp } from "../lib/app";
import { Spinner } from "../components/ui";

export default function Auth({ mode }) {
  const register = mode === "register";
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const { login } = useApp();
  const nav = useNavigate();
  const loc = useLocation();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await API.post(`/auth/${register ? "register" : "login"}`, f);
      login(data.user, data.token);
      toast.success(register ? `Welcome, ${data.user.name.split(" ")[0]}!` : "Welcome back!");
      nav(register ? "/profile?welcome=1" : loc.state?.from || "/scan", { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl items-center gap-10 md:grid-cols-2">
      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
        <p className="eyebrow">{register ? "Create your account" : "Welcome back"}</p>
        <h1 className="mt-3 text-5xl font-semibold leading-tight">{register ? <>Start your <span className="gradient-text italic">skin story</span></> : <>Good to see <span className="gradient-text italic">you</span></>}</h1>
        <p className="mt-4 text-ink-soft">{register ? "Track your skin over time, save label checks and get a routine made for you." : "Your scans, routine and saved labels are waiting."}</p>
      </motion.div>
      <motion.form onSubmit={submit} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card space-y-4 p-7">
        {register && (
          <div><label className="label" htmlFor="name">Name</label>
            <input id="name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Your name" required autoComplete="name" /></div>
        )}
        <div><label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="you@example.com" required autoComplete="email" /></div>
        <div><label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder={register ? "At least 6 characters" : "Your password"} required minLength={register ? 6 : undefined} autoComplete={register ? "new-password" : "current-password"} /></div>
        <button disabled={busy} className="btn-primary w-full py-3.5">{busy ? <Spinner /> : <>{register ? "Create account" : "Log in"} <ArrowRight size={18} /></>}</button>
        <p className="text-center text-sm text-ink-soft">
          {register ? "Already have an account? " : "New to SkinScan? "}
          <Link to={register ? "/login" : "/register"} className="font-semibold text-peach-600 hover:underline">{register ? "Log in" : "Create one"}</Link>
        </p>
      </motion.form>
    </div>
  );
}
