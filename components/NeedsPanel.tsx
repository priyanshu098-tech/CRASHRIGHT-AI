"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Braces, CheckCircle2, Users } from "lucide-react";
import { CLASSIFIER_RULES } from "@/lib/classifier";
import { NEED_BANNER } from "@/lib/constants";
import type { Need, Strength } from "@/lib/types";

const strengthStyle: Record<Strength, string> = {
  HIGH: "border-crimson/40 bg-crimson/10 text-crimson",
  MEDIUM: "border-amber/40 bg-amber/10 text-amber",
  LOW: "border-cyan/40 bg-cyan/10 text-cyan",
};

export default function NeedsPanel({ needs, missingEvidence, massCasualty }: { needs: Need[]; missingEvidence: string[]; massCasualty: boolean }) {
  return (
    <section className="glass overflow-hidden" aria-labelledby="needs-title">
      <div className="border-b border-slate-700/40 p-5">
        <div className="flex items-start justify-between gap-4">
          <div><p className="eyebrow">01 / Probable needs</p><h2 id="needs-title" className="section-title">Capability signal, not a diagnosis</h2></div>
          <Braces className="h-5 w-5 text-cyan" />
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-cyan/20 bg-cyan/[0.05] p-3 text-xs leading-5 text-cyan-50">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan" /><span>{NEED_BANNER}</span>
        </div>
        {massCasualty && <div className="mt-3 flex items-center gap-2 rounded-lg border border-crimson/40 bg-crimson/10 p-3 text-xs font-bold uppercase tracking-wider text-crimson"><Users className="h-4 w-4" /> Mass-casualty flag · injured count 3+ · dispatcher review</div>}
      </div>
      <div className="p-5">
        {needs.length === 0 ? <p className="muted">No probable capability needs were generated from the supplied evidence. Review missing evidence with the dispatcher or medical officer.</p> : (
          <motion.div layout className="space-y-3">
            <AnimatePresence mode="popLayout">
              {needs.map((need) => (
                <motion.article layout key={need.service} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, scale: 0.96 }} className="rounded-xl border border-slate-700/40 bg-slate-950/50 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-100">{need.service}</h3>
                    <span className={`chip ${strengthStyle[need.strength]}`}>{need.strength}</span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-400">{need.reason}</p>
                  {need.missing_evidence.length > 0 && <ul className="mt-2 space-y-1">{need.missing_evidence.map((item) => <li key={item} className="flex items-center gap-1.5 text-[10px] text-amber"><AlertTriangle className="h-3 w-3" />{item}</li>)}</ul>}
                </motion.article>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
        {missingEvidence.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber/25 bg-amber/[0.045] p-3.5">
            <p className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-amber"><AlertTriangle className="h-3.5 w-3.5" /> Missing evidence · no silent imputation</p>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">{missingEvidence.map((item) => <li key={item} className="text-xs text-amber-100/70">• {item}</li>)}</ul>
          </div>
        )}
        <details className="group mt-4 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <summary className="cursor-pointer font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 group-open:text-cyan">Readable rule table · R01–R09</summary>
          <div className="mt-3 space-y-2">{CLASSIFIER_RULES.map((rule) => <div key={rule.rule} className="grid gap-1 border-b border-slate-800/70 pb-2 text-[10px] leading-4 last:border-0 sm:grid-cols-[36px_1fr]"><span className="font-mono text-cyan">{rule.rule}</span><span><strong className="font-medium text-slate-300">{rule.when}</strong><span className="mt-0.5 block text-slate-500">{rule.output}</span></span></div>)}</div>
        </details>
      </div>
    </section>
  );
}
