"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, RefreshCw, ShieldCheck, ShieldX } from "lucide-react";
import { useEffect, useState } from "react";
import { shortHash } from "@/lib/format";
import type { AuditEvent } from "@/lib/types";

interface AuditResponse {
  events: AuditEvent[];
  chain_valid: boolean;
  first_bad_seq: number | null;
  verified_events: number;
  scope: string;
  error?: string;
}

export default function AuditChainViewer() {
  const [data, setData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function load(incidentId = filter) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/audit${incidentId ? `?incident_id=${encodeURIComponent(incidentId)}` : ""}`, { cache: "no-store" });
      const body = await response.json() as AuditResponse;
      if (!response.ok) throw new Error(body.error ?? "Audit query failed");
      setData(body);
      window.dispatchEvent(new Event("crashright:pulse"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Audit query failed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(""); }, []); // Initial and ?demo=show views both load the latest chain.

  const copyHash = async (event: AuditEvent) => {
    try {
      await navigator.clipboard.writeText(event.hash);
      setCopied(event.seq);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setError("Clipboard access is unavailable. Select the full hash from the event title.");
    }
  };

  return (
    <section className="glass overflow-hidden" aria-labelledby="audit-chain-title">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/40 p-5">
        <div><p className="eyebrow">Append-only / SHA-256</p><h2 id="audit-chain-title" className="section-title">Hash-chain inspector</h2><p className="mt-1 text-xs text-slate-500">Genesis prev_hash = 64 zeros · canonical sorted JSON · no precise location in audit payloads</p></div>
        <button type="button" onClick={() => load()} disabled={loading} className="btn-secondary"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Verify chain</button>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); load(filter.trim()); }} className="flex flex-wrap gap-2 border-b border-slate-800/70 bg-slate-950/30 p-4"><label htmlFor="audit-filter" className="sr-only">Filter by random incident ID</label><input id="audit-filter" className="input-dark numeric max-w-md flex-1" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter by random incident ID (optional)" /><button type="submit" className="btn-secondary">Apply filter</button>{filter && <button type="button" onClick={() => { setFilter(""); load(""); }} className="btn-ghost">Clear</button>}</form>
      {error && <p role="alert" className="border-b border-crimson/20 bg-crimson/5 p-4 text-xs text-crimson">{error}</p>}
      <div className="flex flex-wrap items-center gap-4 border-b border-slate-800/70 px-5 py-4">
        {data && <span className={`chip ${data.chain_valid ? "border-emerald/40 bg-emerald/10 text-emerald" : "border-crimson/40 bg-crimson/10 text-crimson"}`}>{data.chain_valid ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldX className="h-3.5 w-3.5" />}{data.chain_valid ? "VALID" : `TAMPERED · first bad seq ${data.first_bad_seq}`}</span>}
        {data && <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">{data.verified_events} events verified · {data.scope}</span>}
        {loading && <span className="font-mono text-[10px] uppercase tracking-wider text-cyan">Recomputing every hash…</span>}
      </div>
      <div className="custom-scroll max-h-[650px] overflow-auto">
        <table className="data-table min-w-[1100px]"><thead className="sticky top-0 z-10"><tr><th>Seq</th><th>UTC timestamp</th><th>Incident</th><th>Type</th><th>Payload · no PII intended</th><th>Prev hash</th><th>Hash / copy</th></tr></thead><tbody><AnimatePresence initial={false}>{data?.events.map((event) => <motion.tr layout key={event.seq} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={data && !data.chain_valid && data.first_bad_seq === event.seq ? "bg-crimson/10" : ""}><td><span className={`numeric grid h-7 w-7 place-items-center rounded-md border text-[10px] font-bold ${data && !data.chain_valid && data.first_bad_seq === event.seq ? "border-crimson text-crimson" : "border-cyan/25 text-cyan"}`}>{event.seq}</span></td><td className="numeric whitespace-nowrap text-[10px] text-slate-500">{event.ts_iso}</td><td className="numeric max-w-44 truncate text-[10px] text-slate-400" title={event.incident_id}>{event.incident_id}</td><td><span className="chip border-slate-600/50 bg-slate-800/40 text-slate-300">{event.type}</span></td><td><code className="block max-w-72 truncate text-[10px] text-slate-500" title={JSON.stringify(event.payload)}>{JSON.stringify(event.payload)}</code></td><td><code className="numeric text-[10px] text-slate-600" title={event.prev_hash}>{shortHash(event.prev_hash)}</code></td><td><button type="button" onClick={() => copyHash(event)} className="flex items-center gap-2 rounded-md border border-slate-700/60 px-2 py-1.5 font-mono text-[10px] text-slate-400 hover:border-cyan/40 hover:text-cyan" title={event.hash}>{copied === event.seq ? <Check className="h-3 w-3 text-emerald" /> : <Copy className="h-3 w-3" />}{shortHash(event.hash)}</button></td></motion.tr>)}</AnimatePresence></tbody></table>
      </div>
      {data?.events.length === 0 && !loading && <p className="p-10 text-center text-sm text-slate-500">No events match this filter. The global chain was still verified before filtering.</p>}
      <div className="border-t border-slate-800/70 bg-slate-950/40 p-4 text-xs leading-5 text-slate-500"><strong className="text-slate-300">Scope note:</strong> incident filtering occurs after global-chain verification. Tamper simulation exists only in automated tests; no destructive control is exposed in this UI. Hash chaining provides tamper evidence, not tamper-proof storage.</div>
    </section>
  );
}
