"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { freshnessColor, getTtlSnapshot } from "@/lib/ttl";
import type { HospitalCapability } from "@/lib/types";

const COLORS = { emerald: "#00ff9d", amber: "#ffb300", crimson: "#ff3b5c", muted: "#64748b" };

export default function TtlRing({ capability, label, size = "md" }: { capability: Pick<HospitalCapability, "status" | "verified_at" | "ttl_minutes">; label?: string; size?: "sm" | "md" }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [capability.verified_at, capability.ttl_minutes]);
  const snapshot = getTtlSnapshot(capability, now ?? 0);
  const color = COLORS[now === null ? "muted" : freshnessColor(snapshot)];
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const remaining = Math.max(0, Math.min(1, snapshot.remaining_ratio ?? 0));
  const remainingSeconds = Math.max(0, Math.floor((capability.ttl_minutes * 60) - (snapshot.age_min ?? capability.ttl_minutes) * 60));
  const dimension = size === "sm" ? "h-14 w-14" : "h-16 w-16";
  return (
    <motion.div layout className="flex min-w-[76px] flex-col items-center gap-1" title={capability.verified_at ? `Verified ${capability.verified_at}; TTL ${capability.ttl_minutes} minutes` : "No verification timestamp"}>
      <div className={`relative ${dimension}`}>
        <svg viewBox="0 0 56 56" className={`h-full w-full -rotate-90 ${snapshot.expired && now !== null ? "expired-pulse" : ""}`} role="img" aria-label={now === null ? "TTL synchronising" : `${label ?? capability.status}: ${snapshot.expired ? "expired" : `${remainingSeconds} seconds remaining`}`}>
          <circle cx="28" cy="28" r={radius} fill="rgba(2,6,23,.7)" stroke="#1e293b" strokeWidth="4" />
          <motion.circle cx="28" cy="28" r={radius} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={circumference} animate={{ strokeDashoffset: circumference * (1 - remaining) }} transition={{ duration: 0.45 }} />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <span className="numeric text-[9px] font-bold" style={{ color }}>{now === null ? "SYNC" : snapshot.effective_status === "unknown" ? "UNKNOWN" : snapshot.expired ? "EXPIRED" : `${Math.round(remaining * 100)}%`}</span>
        </div>
      </div>
      {label && <span className="max-w-24 truncate text-center font-mono text-[9px] font-semibold uppercase tracking-wider text-slate-400">{label}</span>}
      <span className="numeric text-center text-[8px] leading-3 text-slate-600">{now === null ? "-- / --" : snapshot.age_min === null ? `no timestamp / ${capability.ttl_minutes}m` : `${Math.floor(snapshot.age_min)}m / ${capability.ttl_minutes}m`}</span>
      {now !== null && !snapshot.expired && snapshot.effective_status !== "unknown" && <span className="numeric text-[8px] text-slate-500">{remainingSeconds}s left</span>}
    </motion.div>
  );
}
