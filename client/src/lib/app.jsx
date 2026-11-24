// App-wide state: the logged-in user and server status (Gemini on/off, analyzer up/down)
import { createContext, useContext, useEffect, useState } from "react";
import API from "./api";

const Ctx = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("ss_user"));
    } catch {
      return null;
    }
  });
  const [config, setConfig] = useState({ ai: null, analyzer: null });

  useEffect(() => {
    API.get("/config").then((r) => setConfig(r.data)).catch(() => setConfig({ ai: "offline", analyzer: false }));
    const onLogout = () => setUser(null);
    window.addEventListener("ss:logout", onLogout);
    return () => window.removeEventListener("ss:logout", onLogout);
  }, []);

  const login = (u, token) => {
    localStorage.setItem("ss_token", token);
    localStorage.setItem("ss_user", JSON.stringify(u));
    setUser(u);
  };
  const logout = () => {
    localStorage.removeItem("ss_token");
    localStorage.removeItem("ss_user");
    setUser(null);
  };

  return <Ctx.Provider value={{ user, login, logout, ...config }}>{children}</Ctx.Provider>;
}

export const useApp = () => useContext(Ctx);
