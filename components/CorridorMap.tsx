"use client";

import { motion } from "framer-motion";
import { Navigation, Radar } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CAPABILITY_SEED_NOTICE, CORRIDOR_POINTS } from "@/lib/constants";
import { getTtlSnapshot } from "@/lib/ttl";
import type { Hospital, RankingResult } from "@/lib/types";

interface Point { lat: number; lon: number }
const BOUNDS = { minLon: 85.48, maxLon: 85.96, minLat: 20.09, maxLat: 20.53 };
const project = (point: Point) => ({
  x: 62 + ((point.lon - BOUNDS.minLon) / (BOUNDS.maxLon - BOUNDS.minLon)) * 676,
  y: 442 - ((point.lat - BOUNDS.minLat) / (BOUNDS.maxLat - BOUNDS.minLat)) * 366,
});

export default function CorridorMap({ hospitals, ranking, origin, selectedHospitalId, onSelect, className = "" }: {
  hospitals: Hospital[];
  ranking?: RankingResult | null;
  origin?: Point | null;
  selectedHospitalId?: string | null;
  onSelect?: (hospitalId: string) => void;
  className?: string;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 30000);
    return () => window.clearInterval(timer);
  }, []);
  const corridor = useMemo(() => CORRIDOR_POINTS.map(project), []);
  const path = corridor.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
  const allRanks = ranking ? [...ranking.ranked, ...ranking.blocked] : [];
  const selected = hospitals.find((hospital) => hospital.id === selectedHospitalId) ?? (selectedHospitalId ? allRanks.find((rank) => rank.hospital_id === selectedHospitalId) : undefined);
  const selectedPoint = selected ? project(selected) : null;
  const selectedName = selected ? ("name" in selected ? selected.name : selected.hospital_name) : "";
  const originPoint = origin ? project(origin) : null;
  const radarCenter = project({ lat: 20.25, lon: 85.82 });

  const hospitalColor = (hospital: Hospital) => {
    const rank = allRanks.find((item) => item.hospital_id === hospital.id);
    if (rank?.blocked) return "#ff3b5c";
    if (hospital.id === selectedHospitalId) return "#00ff9d";
    if (now === null) return "#00e5ff";
    const snapshots = Object.values(hospital.capabilities).map((capability) => getTtlSnapshot(capability, now));
    if (snapshots.some((snapshot) => snapshot.expired)) return "#ff3b5c";
    if (snapshots.some((snapshot) => snapshot.effective_status === "unavailable" || snapshot.effective_status === "unknown")) return "#ffb300";
    const averageRemaining = snapshots.reduce((sum, snapshot) => sum + (snapshot.remaining_ratio ?? 0), 0) / snapshots.length;
    return averageRemaining > 0.5 ? "#00ff9d" : averageRemaining >= 0.2 ? "#ffb300" : "#ff3b5c";
  };

  return (
    <section className={`glass relative overflow-hidden ${className}`} aria-labelledby="corridor-map-title">
      <div className="flex items-center justify-between border-b border-slate-700/40 px-5 py-4">
        <div><p className="eyebrow">NH-16 / Spatial schematic</p><h2 id="corridor-map-title" className="section-title">Corridor capability mesh</h2></div>
        <Radar className="h-5 w-5 text-cyan" />
      </div>
      <div className="relative">
        <div className="grid-fade pointer-events-none absolute inset-0 opacity-60" />
        <svg viewBox="0 0 800 500" className="relative block h-auto w-full" role="img" aria-label="Schematic NH-16 corridor from Tangi through Khordha and Bhubaneswar to Cuttack with hospital capability dots">
          <defs>
            <linearGradient id="roadGradient" x1="0" x2="1"><stop offset="0" stopColor="#ff2bd6" stopOpacity=".45" /><stop offset=".5" stopColor="#00e5ff" /><stop offset="1" stopColor="#00ff9d" stopOpacity=".65" /></linearGradient>
            <radialGradient id="radarGradient"><stop offset="0" stopColor="#00e5ff" stopOpacity=".22" /><stop offset="1" stopColor="#00e5ff" stopOpacity="0" /></radialGradient>
            <filter id="dotGlow"><feGaussianBlur stdDeviation="4" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          {[110, 210, 310].map((radius) => <circle key={radius} cx={radarCenter.x} cy={radarCenter.y} r={radius} fill="none" stroke="#00e5ff" strokeOpacity=".07" strokeDasharray="3 8" />)}
          <circle cx={radarCenter.x} cy={radarCenter.y} r="120" fill="url(#radarGradient)" opacity=".32" />
          <g className="animate-radar" style={{ transformOrigin: `${radarCenter.x}px ${radarCenter.y}px` }}>
            <path d={`M${radarCenter.x},${radarCenter.y} L${radarCenter.x + 115},${radarCenter.y} A115,115 0 0 0 ${radarCenter.x + 82},${radarCenter.y - 81} Z`} fill="#00e5ff" opacity=".07" />
            <line x1={radarCenter.x} y1={radarCenter.y} x2={radarCenter.x + 115} y2={radarCenter.y} stroke="#00e5ff" strokeOpacity=".35" />
          </g>
          <path d="M20 400 C180 330 220 390 360 280 S620 180 790 70" fill="none" stroke="#334155" strokeOpacity=".25" strokeWidth="2" />
          <path d="M40 110 C230 190 400 80 760 260" fill="none" stroke="#334155" strokeOpacity=".18" strokeWidth="2" strokeDasharray="5 9" />
          <path d={path} fill="none" stroke="#00e5ff" strokeOpacity=".12" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
          <motion.path d={path} fill="none" stroke="url(#roadGradient)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8 }} />
          <path d={path} fill="none" stroke="#d9fbff" strokeOpacity=".45" strokeWidth="1" strokeDasharray="2 12" />
          {corridor.map((point, index) => <g key={CORRIDOR_POINTS[index].name}><circle cx={point.x} cy={point.y} r="5" fill="#05070d" stroke="#00e5ff" strokeWidth="2" /><text x={point.x + 10} y={point.y - 10} fill="#94a3b8" fontSize="11" fontFamily="monospace" letterSpacing="1">{CORRIDOR_POINTS[index].name.toUpperCase()}</text></g>)}
          {originPoint && selectedPoint && <g><path d={`M${originPoint.x},${originPoint.y} L${selectedPoint.x},${selectedPoint.y}`} stroke="#00ff9d" strokeOpacity=".18" strokeWidth="8" /><path className="route-dash" d={`M${originPoint.x},${originPoint.y} L${selectedPoint.x},${selectedPoint.y}`} stroke="#00ff9d" strokeWidth="2.5" fill="none" /></g>}
          {originPoint && <g transform={`translate(${originPoint.x} ${originPoint.y})`}><circle r="12" fill="#ff2bd6" opacity=".12" className="animate-pulseSoft" /><circle r="5" fill="#ff2bd6" filter="url(#dotGlow)" /><text x="10" y="18" fill="#ff2bd6" fontSize="9" fontFamily="monospace">ORIGIN</text></g>}
          {hospitals.map((hospital) => {
            const point = project(hospital);
            const color = hospitalColor(hospital);
            const rank = allRanks.find((item) => item.hospital_id === hospital.id);
            const isSelected = hospital.id === selectedHospitalId;
            return <g key={hospital.id} transform={`translate(${point.x} ${point.y})`} role={onSelect ? "button" : undefined} tabIndex={onSelect ? 0 : undefined} onClick={() => onSelect?.(hospital.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") onSelect?.(hospital.id); }} className={onSelect ? "cursor-pointer outline-none" : ""} aria-label={`${hospital.name}; ${CAPABILITY_SEED_NOTICE}`}>
              <title>{hospital.name} — {hospital.segment}. {CAPABILITY_SEED_NOTICE}.{rank ? ` Travel ${rank.travel_min} min; total ${rank.total_cost} min; ${rank.blocked ? "blocked" : "not blocked"}.` : ""}</title>
              {isSelected && <circle r="17" fill="none" stroke={color} strokeOpacity=".45" className="animate-pulseSoft" />}
              <circle r={isSelected ? 8 : 6} fill="#05070d" stroke={color} strokeWidth="3" filter="url(#dotGlow)" />
              <circle r="2" fill={color} />
              <text x="11" y="4" fill={isSelected ? "#e6edf7" : "#64748b"} fontSize={isSelected ? "10" : "8"} fontFamily="monospace">{hospital.name.length > 25 ? `${hospital.name.slice(0, 24)}…` : hospital.name}</text>
            </g>;
          })}
        </svg>
        <div className="pointer-events-none absolute right-4 top-4 rounded-md border border-slate-700/50 bg-slate-950/70 px-2 py-1 font-mono text-[8px] uppercase tracking-widest text-slate-500">Schematic · not to scale</div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-700/40 px-5 py-3">
        <span className="flex items-center gap-1.5 text-[9px] text-slate-500"><i className="h-2 w-2 rounded-full bg-emerald" />Fresh / selected</span>
        <span className="flex items-center gap-1.5 text-[9px] text-slate-500"><i className="h-2 w-2 rounded-full bg-amber" />Ageing / limited</span>
        <span className="flex items-center gap-1.5 text-[9px] text-slate-500"><i className="h-2 w-2 rounded-full bg-crimson" />Expired / blocked</span>
        <span className="ml-auto flex items-center gap-1.5 font-mono text-[9px] uppercase text-slate-600"><Navigation className="h-3 w-3" />Dashed line = selected route</span>
      </div>
      {selected && <div className="border-t border-cyan/15 bg-cyan/[0.035] px-5 py-3 text-xs text-slate-300"><span className="font-semibold text-cyan">{selectedName}</span><span className="ml-2 text-slate-500">{CAPABILITY_SEED_NOTICE}</span></div>}
    </section>
  );
}
