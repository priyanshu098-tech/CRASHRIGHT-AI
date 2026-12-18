"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownUp, Clock3, ExternalLink, FlaskConical, Play, RefreshCcw, Route, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { haversineKm } from "@/lib/osrm";
import type { HandoffPayload, Hospital, HospitalRank, RankingResult } from "@/lib/types";
import HospitalCard from "./HospitalCard";

export default function RankingPanel({ incidentId, origin, hospitals, ranking, loading, onRank, onHospitalsUpdated, notify }: {
  incidentId: string | null;
  origin: { lat: number; lon: number } | null;
  hospitals: Hospital[];
  ranking: RankingResult | null;
  loading: boolean;
  onRank: () => Promise<RankingResult | null>;
  onHospitalsUpdated: () => Promise<void>;
  notify: (type: "success" | "error" | "info", message: string) => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [handoff, setHandoff] = useState<HandoffPayload | null>(null);
  const allRanks = ranking ? [...ranking.ranked, ...ranking.blocked] : [];
  const nearest = allRanks.length ? [...allRanks].sort((a, b) => a.travel_min - b.travel_min)[0] : origin && hospitals.length ? hospitals.map((hospital) => ({ hospital, distance: haversineKm(origin.lat, origin.lon, hospital.lat, hospital.lon) })).sort((a, b) => a.distance - b.distance)[0]?.hospital : null;
  const nearestId = nearest && "hospital_id" in nearest ? nearest.hospital_id : nearest?.id;
  const nearestName = nearest && "hospital_name" in nearest ? nearest.hospital_name : nearest?.name;
  const nearestCtTtl = nearestId ? hospitals.find((hospital) => hospital.id === nearestId)?.capabilities.CT?.ttl_minutes ?? 240 : 240;

  const pulse = () => window.dispatchEvent(new Event("crashright:pulse"));
  const runRank = async () => {
    const result = await onRank();
    if (result) { pulse(); setHandoff(null); }
  };

  const demoCapability = async (mode: "expire" | "reverify") => {
    if (!nearestId) { notify("error", "Rank or select an origin before using the nearest-hospital demo control."); return; }
    setDemoBusy(true);
    const previousRecommendation = ranking?.recommended_hospital_id;
    try {
      const response = await fetch(`/api/demo/${mode}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hospital_id: nearestId, service: "CT", ...(mode === "expire" ? { age_minutes: nearestCtTtl + 1 } : {}) }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Capability demo update failed");
      await onHospitalsUpdated();
      const next = incidentId ? await onRank() : null;
      pulse();
      if (next && previousRecommendation && next.recommended_hospital_id !== previousRecommendation) {
        notify("info", `Ranking flip: ${previousRecommendation} → ${next.recommended_hospital_id}. Review the changed CT mismatch and staleness rows.`);
      } else {
        notify("success", `CT ${mode === "expire" ? "expired" : "re-verified"} at ${nearestName}. Audit event appended; scores refreshed.`);
      }
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Capability demo update failed");
    } finally {
      setDemoBusy(false);
    }
  };

  const confirm = async (hospitalId: string, reason?: string) => {
    if (!incidentId) return;
    setBusyId(hospitalId);
    try {
      const response = await fetch(`/api/incidents/${encodeURIComponent(incidentId)}/confirm`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hospital_id: hospitalId, ...(reason ? { override_reason: reason } : {}) }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message ?? body.error ?? "Confirmation failed");
      setHandoff(body as HandoffPayload);
      pulse();
      notify("success", `Destination ${body.confirmation.status}. Handoff generated; audit sequence ${body.audit_seq} recorded.`);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Confirmation failed");
    } finally {
      setBusyId(null);
    }
  };

  const card = (rank: HospitalRank, index: number, blocked = false) => <HospitalCard key={rank.hospital_id} rank={rank} position={blocked ? index + 1 : index + 1} recommended={!blocked && ranking?.recommended_hospital_id === rank.hospital_id} requiresOverride={blocked || ranking?.recommended_hospital_id !== rank.hospital_id} busy={busyId === rank.hospital_id} onConfirm={confirm} />;

  return (
    <section className="glass overflow-hidden" aria-labelledby="ranking-title">
      <div className="border-b border-slate-700/40 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">02 / Transparent routing</p><h2 id="ranking-title" className="section-title">Ranked receiving options</h2></div><Route className="h-5 w-5 text-cyan" /></div>
        <div className="mt-4 rounded-lg border border-slate-700/50 bg-slate-950/60 p-3 font-mono text-[10px] leading-5 text-slate-400"><span className="text-cyan">total cost</span> = travel + min(mismatch, 50) + min(staleness, 30)<br /><span className="text-slate-600">Tie-break: total → travel → fewer missing HIGH → recent relevant verification</span></div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={runRank} disabled={!incidentId || !origin || loading} className="btn-primary"><Play className="h-4 w-4" />{loading ? "Scoring corridor…" : ranking ? "Re-run ranking" : "Rank receiving hospitals"}</button>
          {!incidentId && <span className="self-center text-xs text-amber">Create an intake first.</span>}
          {incidentId && !origin && <span className="self-center text-xs text-amber">Coordinates are required.</span>}
        </div>
      </div>
      <div className="border-b border-slate-700/40 bg-magenta/[0.025] p-5">
        <div className="flex items-center gap-2"><FlaskConical className="h-4 w-4 text-magenta" /><h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-magenta">Live TTL demonstration · non-destructive re-verification available</h3></div>
        <p className="mt-2 text-xs leading-5 text-slate-500">Nearest CT target: <strong className="font-semibold text-slate-300">{nearestName ?? "run ranking to identify"}</strong>. Expiry changes only synthetic PoC seed state and writes an audit event.</p>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={!nearestId || demoBusy} onClick={() => demoCapability("expire")} className="btn-secondary border-crimson/30 text-xs text-crimson hover:border-crimson hover:text-crimson"><Clock3 className="h-3.5 w-3.5" />Expire CT at nearest hospital now</button><button type="button" disabled={!nearestId || demoBusy} onClick={() => demoCapability("reverify")} className="btn-secondary border-emerald/30 text-xs text-emerald hover:border-emerald hover:text-emerald"><RefreshCcw className={`h-3.5 w-3.5 ${demoBusy ? "animate-spin" : ""}`} />Re-verify CT at nearest hospital</button></div>
      </div>
      {ranking && <div className="flex flex-wrap items-center gap-3 border-b border-slate-800/70 px-5 py-3 font-mono text-[9px] uppercase tracking-wider text-slate-500"><span className={ranking.travel_source === "osrm" ? "text-emerald" : "text-amber"}>Travel source · {ranking.travel_source}</span><span>Golden Hour · {ranking.golden_hour_min}m ASSUMPTION</span>{ranking.unstable && <span className="text-crimson">Unstable fallback active</span>}<span className="ml-auto normal-case tracking-normal">{ranking.travel_label}</span></div>}
      <div className="space-y-4 p-5">
        {!ranking && !loading && <div className="grid min-h-56 place-items-center rounded-2xl border border-dashed border-slate-700/60 bg-slate-950/30 p-8 text-center"><div><ArrowDownUp className="mx-auto h-8 w-8 text-slate-700" /><p className="mt-3 text-sm font-semibold text-slate-400">No ranking yet</p><p className="mx-auto mt-2 max-w-md text-xs leading-5 text-slate-600">Create an intake, confirm an approximate origin, then run the transparent routing formula. OSRM failure automatically uses the labelled deterministic fallback.</p></div></div>}
        {loading && <div className="grid min-h-40 place-items-center"><div className="text-center"><span className="mx-auto block h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-cyan" /><p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-cyan">Evaluating travel, capability and TTL</p></div></div>}
        <AnimatePresence mode="popLayout">{ranking?.ranked.map((rank, index) => <div key={rank.hospital_id}>{card(rank, index)}</div>)}</AnimatePresence>
        {ranking && ranking.ranked.length === 0 && !loading && <div className="rounded-xl border border-crimson/30 bg-crimson/5 p-5 text-sm text-crimson"><ShieldAlert className="mb-2 h-5 w-5" />No non-blocked alternative. Dispatcher escalation is required; no automatic destination is selected.</div>}
      </div>
      {ranking && ranking.blocked.length > 0 && <div className="border-t border-crimson/20 bg-crimson/[0.018] p-5"><div className="mb-4"><p className="eyebrow text-crimson">Filtered / blocked</p><h3 className="section-title">Not recommended while an alternative exists</h3><p className="muted mt-1">These remain visible for transparent review. Selection requires an override reason code.</p></div><div className="space-y-4">{ranking.blocked.map((rank, index) => card(rank, index, true))}</div></div>}
      <AnimatePresence>{handoff && incidentId && <motion.div id="handoff" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="border-t border-emerald/25 bg-emerald/[0.045] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow text-emerald">Handoff ready</p><h3 className="section-title">{handoff.destination.hospital_name}</h3><p className="mt-1 text-xs text-slate-500">Confirmation audit seq {handoff.audit_seq} · {handoff.confirmation.status}</p></div><div className="flex gap-2"><Link href={`/handoff/${encodeURIComponent(incidentId)}`} className="btn-primary">Open printable ER handoff<ExternalLink className="h-4 w-4" /></Link><a href={`/api/handoff/${encodeURIComponent(incidentId)}`} className="btn-secondary">JSON</a></div></div></motion.div>}</AnimatePresence>
    </section>
  );
}
