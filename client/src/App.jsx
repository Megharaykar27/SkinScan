import { Suspense, lazy, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Toaster } from "react-hot-toast";
import Navbar from "./components/Navbar";
import Blobs from "./components/Blobs";
import { useApp } from "./lib/app";

const Home = lazy(() => import("./pages/Home"));
const Auth = lazy(() => import("./pages/Auth"));
const Scan = lazy(() => import("./pages/Scan"));
const ScanResult = lazy(() => import("./pages/ScanResult"));
const Labels = lazy(() => import("./pages/Labels"));
const Routine = lazy(() => import("./pages/Routine"));
const Progress = lazy(() => import("./pages/Progress"));
const Profile = lazy(() => import("./pages/Profile"));

function Private({ children }) {
  const { user } = useApp();
  const loc = useLocation();
  return user ? children : <Navigate to="/login" replace state={{ from: loc.pathname }} />;
}

const Page = ({ children }) => (
  <motion.main
    initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
    exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    className="mx-auto w-[min(1160px,calc(100%-1.5rem))] pb-28 pt-10 md:pb-16"
  >
    {children}
  </motion.main>
);

const Loading = () => (
  <div className="mx-auto mt-24 w-[min(1160px,calc(100%-1.5rem))] space-y-4">
    <div className="skeleton h-12 w-72" />
    <div className="skeleton h-64 w-full" />
  </div>
);

export default function App() {
  const loc = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [loc.pathname]); // new page starts at the top
  const { analyzer, user } = useApp();
  return (
    <>
      <Blobs />
      <Navbar />
      {user && analyzer === false && (
        <div className="mx-auto mt-4 w-[min(1160px,calc(100%-1.5rem))] rounded-2xl border border-peach-300 bg-peach-100 px-4 py-2.5 text-sm text-peach-600">
          The skin analysis engine isn't running. Start everything with <code className="rounded bg-white px-1">npm run dev</code> in the project folder.
        </div>
      )}
      <Suspense fallback={<Loading />}>
        <AnimatePresence mode="wait">
          <Routes location={loc} key={loc.pathname}>
            <Route path="/" element={<Page><Home /></Page>} />
            <Route path="/login" element={<Page><Auth mode="login" /></Page>} />
            <Route path="/register" element={<Page><Auth mode="register" /></Page>} />
            <Route path="/scan" element={<Private><Page><Scan /></Page></Private>} />
            <Route path="/scans/:id" element={<Private><Page><ScanResult /></Page></Private>} />
            <Route path="/labels" element={<Private><Page><Labels /></Page></Private>} />
            <Route path="/routine" element={<Private><Page><Routine /></Page></Private>} />
            <Route path="/progress" element={<Private><Page><Progress /></Page></Private>} />
            <Route path="/profile" element={<Private><Page><Profile /></Page></Private>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AnimatePresence>
      </Suspense>
      <Toaster position="top-center" toastOptions={{ style: { borderRadius: "999px", background: "#2A2230", color: "#fff", fontWeight: 600 } }} />
    </>
  );
}
