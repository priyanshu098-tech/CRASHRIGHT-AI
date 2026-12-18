"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { CAPABILITY_SEED_NOTICE } from "@/lib/constants";
import { getTtlSnapshot } from "@/lib/ttl";
import { SERVICE_NAMES } from "@/lib/types";
import type { Hospital, Service } from "@/lib/types";

const statusLabel = (status: string) => status === "available" ? "A" : status === "unavailable" ? "U" : status === "expired" ? "X" : "?";
const statusColor = (status: string) => status === "available" ? "text-emerald border-emerald/30 bg-emerald/5" : status === "unavailable" || status === "expired" ? "text-crimson border-crimson/30 bg-crimson/5" : "text-slate-400 border-slate-600/40 bg-slate-800/30";

export default function HospitalMatrix({ hospitals, onRefresh, refreshing = false }: { hospitals: Hospital[]; onRefresh: () => void; refreshing?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 15000);
    return () => window.clearInterval(timer);
  }, [hospitals]);
  const cell = (hospital: Hospital, service: Service) => {
    const capability = hospital.capabilities[service];
    if (!capability) return { label: "?", color: statusColor("unknown"), age: "missing", title: "Capability row missing" };
    const snapshot = getTtlSnapshot(capability, now ?? 0);
    const effective = now === null ? capability.status : snapshot.effective_status;
    return {
      label: statusLabel(effective),
      color: statusColor(effective),
      age: now === null || snapshot.age_min === null ? "—" : `${Math.floor(snapshot.age_min)}/${capability.ttl_minutes}m`,
      title: `${service}: ${effective}; verifier ${capability.verifier}; verified ${capability.verified_at ?? "unknown"}; TTL ${capability.ttl_minutes}m. ${CAPABILITY_SEED_NOTICE}`,
    };
  };
  return (
    <section className="glass overflow-hidden" aria-labelledby="matrix-title">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/40 p-5">
        <div><p className="eyebrow">Capability / per-field TTL</p><h2 id="matrix-title" className="section-title">Receiving hospital matrix</h2><p className="mt-1 text-xs font-medium text-amber">{CAPABILITY_SEED_NOTICE}</p></div>
        <button type="button" onClick={onRefresh} disabled={refreshing} className="btn-secondary px-3 py-2 text-xs"><RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />Refresh</button>
      </div>
      <div className="flex flex-wrap gap-4 border-b border-slate-800/70 px-5 py-3 font-mono text-[9px] uppercase tracking-wider text-slate-500"><span><strong className="text-emerald">A</strong> available</span><span><strong className="text-crimson">U</strong> unavailable</span><span><strong className="text-crimson">X</strong> expired</span><span><strong className="text-slate-300">?</strong> unknown</span><span className="ml-auto">Cell = status / age ÷ TTL</span></div>
      <div className="custom-scroll overflow-x-auto">
        <table className="data-table min-w-[1050px]">
          <thead><tr><th className="sticky left-0 z-10 min-w-56 bg-slate-950">Hospital / segment</th>{SERVICE_NAMES.map((service) => <th key={service} className="min-w-24 text-center">{service}<span className="mt-1 block text-[8px] normal-case tracking-normal text-slate-600">TTL {hospitals[0]?.capabilities[service]?.ttl_minutes ?? "—"}m</span></th>)}</tr></thead>
          <tbody>{hospitals.map((hospital) => <tr key={hospital.id}><th className="sticky left-0 z-10 border-b border-slate-800/70 bg-slate-950/95 px-3 py-3 text-left"><span className="block max-w-52 text-xs font-semibold normal-case tracking-normal text-slate-200">{hospital.name}</span><span className="numeric mt-1 block text-[9px] font-normal normal-case tracking-normal text-slate-600">{hospital.segment} · {hospital.lat.toFixed(4)}, {hospital.lon.toFixed(4)}</span></th>{SERVICE_NAMES.map((service) => {
            const item = cell(hospital, service);
            return <td key={service} className="px-2 py-2 text-center" title={item.title}><span className={`mx-auto grid h-8 w-8 place-items-center rounded-lg border font-mono text-xs font-bold ${item.color}`}>{item.label}</span><span className="numeric mt-1 block text-[8px] text-slate-600">{item.age}</span></td>;
          })}</tr>)}</tbody>
        </table>
      </div>
      {hospitals.length === 0 && <p className="p-8 text-center text-sm text-slate-500">Loading deterministic capability seeds…</p>}
    </section>
  );
}
