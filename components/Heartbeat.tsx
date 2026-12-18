"use client";

import { motion } from "framer-motion";

export default function Heartbeat({ active = true, label = "LIVE" }: { active?: boolean; label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-slate-400" title="Interface heartbeat; not a patient monitor">
      <span className="relative flex h-2.5 w-2.5">
        {active && <motion.span className="absolute inline-flex h-full w-full rounded-full bg-emerald" animate={{ scale: [1, 1.9, 1], opacity: [0.65, 0, 0.65] }} transition={{ duration: 1.8, repeat: Infinity }} />}
        <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${active ? "bg-emerald" : "bg-slate-600"}`} />
      </span>
      {label}
    </span>
  );
}
