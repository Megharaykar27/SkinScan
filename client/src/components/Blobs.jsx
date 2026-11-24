// Soft, slowly drifting colour blobs behind every page
import { motion, useMotionValue, useSpring } from "framer-motion";
import { useEffect } from "react";

export default function Blobs() {
  const x = useMotionValue(-400), y = useMotionValue(-400);
  const sx = useSpring(x, { stiffness: 40, damping: 20 }), sy = useSpring(y, { stiffness: 40, damping: 20 });
  useEffect(() => {
    const move = (e) => { x.set(e.clientX - 200); y.set(e.clientY - 200); };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [x, y]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -left-32 top-10 h-[420px] w-[420px] animate-drift rounded-full bg-peach-200/60 blur-3xl" />
      <div className="absolute -right-24 top-1/3 h-[380px] w-[380px] animate-drift rounded-full bg-mint-200/60 blur-3xl [animation-delay:-5s]" />
      <div className="absolute bottom-[-120px] left-1/3 h-[360px] w-[360px] animate-drift rounded-full bg-lilac-100/80 blur-3xl [animation-delay:-9s]" />
      <motion.div style={{ x: sx, y: sy }} className="absolute h-[400px] w-[400px] rounded-full bg-peach-100/50 blur-3xl" />
    </div>
  );
}
