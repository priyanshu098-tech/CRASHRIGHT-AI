"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Download, FlaskConical, Play, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SIMULATION_LABEL } from "@/lib/constants";
import type { SimulationResult } from "@/lib/types";

function AnimatedNumber({ value, suffix = "", decimals = 2 }: { value: number; suffix?: string; decimals?: number }) {
  const [display, setDisplay] = useState(0);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (reducedMotion) { setDisplay(value); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (time: number) => {
      const progress = Math.min(1, (time - start) / 850);
      setDisplay(value * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reducedMotion]);
  return <span className="numeric">{display.toFixed(decimals)}{suffix}</span>;
}

export default function SimulationPanel() {
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(false);

  async function run() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/simulate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seed: 108, cases: 100 }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Simulation failed");
      setResult(body as SimulationResult);
      window.dispatchEvent(new Event("crashright:pulse"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Simulation failed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("demo") === "run" && !started.current) {
      started.current = true;
      run();
    }
  }, []);

  const download = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `crashright-simulated-seed-${result.seed}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const metricCards = result ? [
    { key: "mismatch", label: "Mismatch avoided", value: result.metrics.mismatch_avoided_pct, suffix: "%", note: `${result.counts.mismatch_avoided_cases} / ${result.counts.nearest_high_critical_gap_cases} nearest-gap cases`, definition: result.metric_definitions.mismatch_avoided_pct, color: "#00ff9d" },
    { key: "delta", label: "Average travel delta", value: result.metrics.avg_travel_delta_min, suffix: " min", note: "CRASHRIGHT minus NEAREST", definition: result.metric_definitions.avg_travel_delta_min, color: "#00e5ff" },
    { key: "golden", label: "Golden Hour violations", value: result.metrics.golden_hour_violation_pct, suffix: "%", note: `${result.counts.ranked_golden_hour_violations} ranked cases`, definition: result.metric_definitions.golden_hour_violation_pct, color: "#ffb300" },
    { key: "surrogate", label: "Simulated transfer-risk surrogate", value: result.metrics.simulated_transfer_risk_exposure_reduction_pct, suffix: "%", note: `${result.counts.transfer_risk_exposure_avoided_cases} / ${result.counts.nearest_high_critical_gap_cases} nearest-gap cases`, definition: result.metric_definitions.simulated_transfer_risk_exposure_reduction_pct, color: "#ff2bd6" },
  ] : [];

  return (
    <div className="space-y-6">
      <section className="glass overflow-hidden">
        <div className="border-b border-amber/25 bg-amber/[0.045] p-5 text-center"><p className="font-mono text-xs font-black uppercase tracking-[0.14em] text-amber sm:text-sm">{SIMULATION_LABEL}</p><p className="mt-2 text-xs text-amber-100/60">Decision support. Not a diagnosis. ER team to assess on arrival.</p></div>
        <div className="flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="eyebrow">Deterministic software experiment</p><h2 className="section-title">NEAREST versus CRASHRIGHT heuristic</h2><p className="mt-2 max-w-3xl text-xs leading-5 text-slate-500">mulberry32 seed 108 · 100 synthetic cases · fixed capability time · repeatable expiry overlay · haversine fallback only · no network and no clinical outcomes</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={run} disabled={loading} className="btn-primary"><Play className="h-4 w-4" />{loading ? "Running 100 cases…" : result ? "Re-run seed 108" : "Run 100-case benchmark"}</button><button type="button" onClick={download} disabled={!result} className="btn-secondary"><Download className="h-4 w-4" />Download JSON</button></div></div>
        {error && <p role="alert" className="mx-5 mb-5 rounded-lg border border-crimson/30 bg-crimson/5 p-3 text-xs text-crimson">{error}</p>}
        {loading && <div className="grid min-h-52 place-items-center border-t border-slate-800/70"><div className="text-center"><FlaskConical className="mx-auto h-8 w-8 animate-pulseSoft text-magenta" /><p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-slate-500">Generating weighted mechanisms, evidence, origins and expiry states</p></div></div>}
        {!result && !loading && <div className="grid min-h-52 place-items-center border-t border-slate-800/70 p-8 text-center"><div><FlaskConical className="mx-auto h-9 w-9 text-slate-700" /><p className="mt-3 text-sm text-slate-400">No benchmark run in this view</p><p className="mt-2 text-xs text-slate-600">The same seed and case count produce byte-identical JSON. POST appends a simulation_run audit event; GET is a pure read.</p></div></div>}
      </section>

      {result && <>
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{metricCards.map((metric, index) => <motion.article key={metric.key} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.08 }} className="glass p-5" title={metric.definition}><div className="flex items-center justify-between"><p className="micro">{metric.label}</p><span className="h-2 w-2 rounded-full" style={{ backgroundColor: metric.color, boxShadow: `0 0 12px ${metric.color}` }} /></div><p className="mt-4 text-3xl font-black text-white"><AnimatedNumber value={metric.value} suffix={metric.suffix} /></p><p className="numeric mt-2 text-[10px] text-slate-500">{metric.note}</p><p className="mt-4 border-t border-slate-800/70 pt-3 text-[10px] leading-5 text-slate-500">{metric.definition}</p></motion.article>)}</section>
        <section className="glass p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">Custom SVG / percentage metrics</p><h2 className="section-title">Simulated surrogate profile</h2></div><span className="chip border-amber/30 bg-amber/5 text-amber"><ShieldAlert className="h-3 w-3" />Not clinical validation</span></div><svg viewBox="0 0 800 230" className="mt-5 block h-auto w-full" role="img" aria-label="Bar chart of simulated mismatch avoided, Golden Hour violations, and transfer-risk surrogate percentages">{[metricCards[0], metricCards[2], metricCards[3]].map((metric, index) => { const y = 30 + index * 68; return <g key={metric.key}><text x="0" y={y + 15} fill="#94a3b8" fontSize="12" fontFamily="monospace">{metric.label.toUpperCase()}</text><rect x="270" y={y} width="440" height="22" rx="6" fill="#111c2e" /><motion.rect x="270" y={y} height="22" rx="6" fill={metric.color} opacity=".75" initial={{ width: 0 }} animate={{ width: 440 * Math.min(100, Math.max(0, metric.value)) / 100 }} transition={{ duration: 0.9, delay: index * 0.12 }} /><text x="725" y={y + 16} fill={metric.color} fontSize="14" fontWeight="700" fontFamily="monospace">{metric.value.toFixed(2)}%</text><text x="270" y={y + 40} fill="#475569" fontSize="9" fontFamily="monospace">0</text><text x="680" y={y + 40} fill="#475569" fontSize="9" fontFamily="monospace">100%</text></g>; })}</svg><p className="rounded-lg border border-amber/20 bg-amber/[0.03] p-3 text-xs leading-5 text-amber-100/60">High surrogate percentages can arise when synthetic cases contain capable alternatives. They are consequences of this model, geometry, and seed. They are not measured performance and must not be presented as patient-outcome evidence.</p></section>
        <section className="glass overflow-hidden"><div className="border-b border-slate-700/40 p-5"><p className="eyebrow">Reproducibility / counts</p><h2 className="section-title">Run ledger</h2></div><div className="grid grid-cols-2 gap-px bg-slate-800/60 sm:grid-cols-3 xl:grid-cols-6">{Object.entries(result.counts).map(([key, value]) => <div key={key} className="bg-slate-950/80 p-4"><p className="micro min-h-8">{key.replaceAll("_", " ")}</p><p className="numeric mt-2 text-2xl font-bold text-cyan">{value}</p></div>)}</div><div className="border-t border-slate-800/70 p-4 font-mono text-[10px] leading-5 text-slate-500">fixed_capability_time = {result.fixed_capability_time}<br />label = {result.label}<br />banner = {result.banner}</div></section>
        <section className="glass overflow-hidden"><div className="border-b border-slate-700/40 p-5"><p className="eyebrow">100 rows / synthetic only</p><h2 className="section-title">Case-level comparison table</h2><p className="mt-1 text-xs text-slate-500">NEAREST minimises travel only. CRASHRIGHT uses the displayed routing heuristic and unstable fallback.</p></div><div className="custom-scroll max-h-[520px] overflow-auto"><table className="data-table min-w-[1250px]"><thead className="sticky top-0 z-10"><tr><th>Case</th><th>Mechanism</th><th>Origin</th><th>Time</th><th>Nearest / min</th><th>Ranked / min</th><th>Delta</th><th>Nearest HIGH critical missing</th><th>Block avoided</th><th>GH violation</th><th>Mass casualty</th></tr></thead><tbody>{result.case_table.map((item) => <tr key={item.case_id}><td className="numeric text-cyan">{item.case_id}</td><td>{item.mechanism}</td><td>{item.origin_segment}</td><td className="numeric">{Math.floor(item.time_of_day_min / 60).toString().padStart(2, "0")}:{String(item.time_of_day_min % 60).padStart(2, "0")}</td><td className="numeric">{item.nearest_hospital_id}<br /><span className="text-slate-500">{item.nearest_travel_min}m</span></td><td className="numeric">{item.ranked_hospital_id ?? "None"}<br /><span className="text-slate-500">{item.ranked_travel_min ?? "—"}m</span></td><td className={`numeric ${item.travel_delta_min !== null && item.travel_delta_min > 0 ? "text-amber" : "text-emerald"}`}>{item.travel_delta_min ?? "—"}</td><td className="max-w-52 text-amber">{item.nearest_high_critical_missing.join(", ") || "None"}</td><td className={item.transfer_risk_exposure_avoided ? "text-emerald" : "text-slate-500"}>{item.transfer_risk_exposure_avoided ? "Yes" : "No"}</td><td className={item.golden_hour_violation ? "text-crimson" : "text-slate-500"}>{item.golden_hour_violation === null ? "—" : item.golden_hour_violation ? "Yes" : "No"}</td><td className={item.mass_casualty ? "text-crimson" : "text-slate-500"}>{item.mass_casualty ? "ACTIVE" : "No"}</td></tr>)}</tbody></table></div></section>
      </>}
    </div>
  );
}
