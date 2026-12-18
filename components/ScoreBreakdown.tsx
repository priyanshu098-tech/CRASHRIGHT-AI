"use client";

import { motion } from "framer-motion";
import type { HospitalRank } from "@/lib/types";

export default function ScoreBreakdown({ rank }: { rank: HospitalRank }) {
  const rows = [
    { label: "Road travel", value: rank.travel_min, color: "#00e5ff", note: rank.travel_source === "osrm" ? "OSRM" : "PoC fallback" },
    { label: "Capability mismatch", value: rank.mismatch_penalty, color: "#ff2bd6", note: "cap 50 min" },
    { label: "Record staleness", value: rank.staleness_penalty, color: "#ffb300", note: "cap 30 min" },
  ];
  const max = Math.max(60, rank.total_cost);
  return (
    <div className="space-y-2.5">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="mb-1 flex items-center justify-between gap-3 text-[10px]">
            <span className="text-slate-400">{row.label} <span className="ml-1 font-mono text-[8px] uppercase text-slate-600">{row.note}</span></span>
            <span className="numeric font-semibold text-slate-200">+{row.value.toFixed(1)}m</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-800/80">
            <motion.div className="h-full rounded-full" style={{ backgroundColor: row.color, boxShadow: `0 0 12px ${row.color}55` }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (row.value / max) * 100)}%` }} transition={{ duration: 0.65 }} />
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 font-mono text-[9px] uppercase tracking-wider text-slate-500">
        <span>Total heuristic cost</span><span className="numeric text-sm font-bold text-white">{rank.total_cost.toFixed(1)} min</span>
      </div>
    </div>
  );
}
