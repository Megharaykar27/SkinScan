import { Link, NavLink, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { FlaskConical, LineChart, LogOut, ScanFace, Sparkles, UserRound } from "lucide-react";
import { useApp } from "../lib/app";

export const APP_LINKS = [
  { to: "/scan", label: "Scan", icon: ScanFace },
  { to: "/labels", label: "Labels", icon: FlaskConical },
  { to: "/routine", label: "Routine", icon: Sparkles },
  { to: "/progress", label: "Progress", icon: LineChart },
  { to: "/profile", label: "My skin", icon: UserRound },
];

export const Logo = () => (
  <Link to="/" className="flex items-center gap-2.5">
    <span className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-to-br from-peach-400 to-mint-400 text-white shadow-soft">
      <ScanFace size={19} />
    </span>
    <span className="font-display text-xl font-semibold tracking-tight">Skin<span className="gradient-text">Scan</span></span>
  </Link>
);

export default function Navbar() {
  const { user, logout } = useApp();
  const nav = useNavigate();
  return (
    <>
      <header className="sticky top-3 z-40 mx-auto w-[min(1160px,calc(100%-1.5rem))]">
        <nav className="card flex items-center justify-between gap-2 rounded-full px-3 py-2 sm:px-4">
          <Logo />
          {user && (
            <ul className="hidden items-center gap-1 md:flex">
              {APP_LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} className="relative block rounded-full px-4 py-2 text-sm font-semibold text-ink-soft transition hover:text-ink">
                    {({ isActive }) => (
                      <>
                        {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                        <span className={`relative ${isActive ? "text-white" : ""}`}>{l.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center gap-1">
            {user ? (
              <button onClick={() => { logout(); nav("/"); }} className="btn-ghost p-2.5" aria-label="Log out" title="Log out"><LogOut size={18} /></button>
            ) : (
              <>
                <Link to="/login" className="btn-ghost hidden text-sm sm:inline-flex">Log in</Link>
                <Link to="/register" className="btn-primary whitespace-nowrap px-4 py-2 text-sm sm:px-5">Get started</Link>
              </>
            )}
          </div>
        </nav>
      </header>
      {user && (
        <nav className="card fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-full px-2 py-1.5 md:hidden">
          {APP_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} aria-label={l.label}
              className={({ isActive }) => `flex flex-col items-center rounded-full px-3 py-1.5 text-[10px] font-semibold ${isActive ? "bg-ink text-white" : "text-ink-soft"}`}>
              <l.icon size={18} />{l.label}
            </NavLink>
          ))}
        </nav>
      )}
    </>
  );
}
