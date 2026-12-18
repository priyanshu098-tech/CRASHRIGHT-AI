"use client";

import { motion } from "framer-motion";
import { AlertOctagon, Check, ChevronDown, Clock3, MapPin, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { OVERRIDE_REASONS } from "@/lib/constants";
import type { HospitalRank } from "@/lib/types";
import ScoreBreakdown from "./ScoreBreakdown";
import TtlRing from "./TtlRing";

const reasonLabels: Record<string, string> = {
  DISPATCHER_JUDGEMENT: "Dispatcher judgement",
  CAPABILITY_VERIFIED_DIRECTLY: "Capability verified directly",
  TRANSPORT_CONSTRAINT: "Transport constraint",
  NO_VERIFIED_ALTERNATIVE: "No verified alternative",
};

export default function HospitalCard({ rank, position, recommended, requiresOverride, busy, onConfirm }: {
  rank: HospitalRank;
  position: number;
  recommended: boolean;
  requiresOverride: boolean;
  busy: boolean;
  onConfirm: (hospitalId: string, reason?: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [expanded, setExpanded] = useState(position === 1);
  return (
    <motion.article layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ layout: { type: "spring", stiffness: 260, damping: 28 } }} className={`relative overflow-hidden rounded-2xl border p-5 backdrop-blur-xl ${rank.blocked ? "border-crimson/30 bg-crimson/[0.035]" : recommended ? "border-emerald/40 bg-emerald/[0.045] shadow-emerald" : "border-slate-700/40 bg-slate-950/60"}`}>
      {recommended && <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald to-transparent" />}
      <div className="flex flex-col gap-5 xl:flex-row">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`numeric grid h-8 w-8 place-items-center rounded-lg border text-xs font-bold ${recommended ? "border-emerald/40 text-emerald" : "border-slate-700 text-slate-500"}`}>{String(position).padStart(2, "0")}</span>
            <div><h3 className="text-base font-semibold text-white">{rank.hospital_name}</h3><p className="mt-1 flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-slate-500"><MapPin className="h-3 w-3" />{rank.segment} · {rank.distance_km.toFixed(1)} km schematic distance</p></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {recommended && <span className="chip border-emerald/40 bg-emerald/10 text-emerald"><ShieldCheck className="h-3 w-3" />Recommended for human review</span>}
            {rank.blocked && <span className="chip border-crimson/40 bg-crimson/10 text-crimson"><AlertOctagon className="h-3 w-3" />Blocked</span>}
            {rank.stabilisation_capable && <span className="chip border-cyan/30 bg-cyan/5 text-cyan">TraumaBay + BloodBank fresh</span>}
            {rank.golden_hour_exceeded && <span className="chip border-amber/40 bg-amber/10 text-amber"><Clock3 className="h-3 w-3" />Golden Hour exceeded</span>}
          </div>
          {rank.block_reason && <p className="mt-3 rounded-lg border border-crimson/25 bg-crimson/5 p-2.5 text-xs font-semibold text-crimson">{rank.block_reason}</p>}
          {rank.flags.length > 0 && <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1">{rank.flags.map((flag) => <li key={flag} className="text-[10px] leading-4 text-amber-100/60">• {flag}</li>)}</ul>}
          <div className="mt-4 flex items-end gap-3 border-y border-slate-800/80 py-3">
            <div><span className="micro block">Estimated travel</span><span className="numeric mt-1 block text-2xl font-bold text-cyan">{rank.travel_min.toFixed(1)}<span className="ml-1 text-xs text-slate-500">min</span></span></div>
            <div className="pb-1 text-[9px] leading-4 text-slate-500">{rank.travel_label}</div>
          </div>
          <button type="button" onClick={() => setExpanded((value) => !value)} className="mt-3 flex w-full items-center justify-between rounded-lg bg-slate-900/60 px-3 py-2 text-left font-mono text-[10px] uppercase tracking-wider text-slate-400 hover:text-cyan" aria-expanded={expanded}>
            Need-level evidence · {rank.needs.length} fields<ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
          {expanded && <div className="custom-scroll mt-3 max-h-80 space-y-3 overflow-y-auto pr-1">
            {rank.needs.length === 0 && <p className="text-xs text-slate-500">No classifier needs supplied for this scoring run.</p>}
            {rank.needs.map((row) => (
              <div key={row.service} className="flex gap-3 rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
                <TtlRing size="sm" label={row.service} capability={{ status: row.field_status, verified_at: row.verified_at, ttl_minutes: row.ttl_minutes }} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-200">{row.service} <span className="ml-1 font-mono text-[8px] text-slate-500">{row.strength}</span></span><span className={`font-mono text-[9px] uppercase ${row.effective_status === "available" ? "text-emerald" : row.effective_status === "unknown" ? "text-slate-400" : "text-crimson"}`}>{row.effective_status}</span></div>
                  <p className="mt-1 font-mono text-[9px] text-slate-500">verifier {row.verifier} · age ratio {row.age_ratio ?? "unknown"}</p>
                  <p className="numeric mt-2 text-[10px] text-slate-400">mismatch +{row.mismatch_penalty}m · staleness +{row.staleness_penalty}m</p>
                  {row.flags.map((flag) => <p key={flag} className="mt-1 text-[9px] text-amber">{flag}</p>)}
                </div>
              </div>
            ))}
          </div>}
        </div>
        <div className="flex w-full shrink-0 flex-col justify-between gap-5 xl:w-72">
          <ScoreBreakdown rank={rank} />
          <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 p-3">
            {requiresOverride && <div className="mb-3"><label htmlFor={`reason-${rank.hospital_id}`} className="micro mb-2 block text-amber">Override reason code · required</label><select id={`reason-${rank.hospital_id}`} className="input-dark text-xs" value={reason} onChange={(event) => setReason(event.target.value)}><option value="">Select reason code</option>{OVERRIDE_REASONS.map((item) => <option key={item} value={item}>{reasonLabels[item]}</option>)}</select></div>}
            <button type="button" disabled={busy || (requiresOverride && !reason)} onClick={() => onConfirm(rank.hospital_id, requiresOverride ? reason : undefined)} className={requiresOverride ? "btn-secondary w-full border-amber/40 text-amber hover:border-amber hover:text-amber" : "btn-primary w-full"}>
              <Check className="h-4 w-4" />{busy ? "Writing audit event…" : requiresOverride ? "Override + confirm as dispatcher" : "Confirm as dispatcher"}
            </button>
            <p className="mt-2 text-center text-[9px] leading-4 text-slate-600">Human attestation in this PoC; authenticated dispatcher identity is not implemented.</p>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
