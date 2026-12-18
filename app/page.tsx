"use client";

import { motion } from "framer-motion";
import { ArrowRight, Braces, CheckCircle2, FileOutput, FlaskConical, Hospital, Radio, Route, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CorridorMap from "@/components/CorridorMap";
import { CAPABILITY_SEED_NOTICE, MANDATORY_BANNER } from "@/lib/constants";
import type { Hospital as HospitalType } from "@/lib/types";

const steps = [
  { number: "01", title: "Three-path intake", text: "Web taps, synthetic SMS numeric codes, or operator-assisted observations preserve unknown evidence.", icon: Radio },
  { number: "02", title: "Readable need labels", text: "A deterministic rule table produces probable capability needs with strength, reasons, and missing evidence.", icon: Braces },
  { number: "03", title: "Transparent receiving rank", text: "Travel, capability mismatch, and per-field staleness remain visible as separate score components.", icon: Route },
  { number: "04", title: "Human-confirmed handoff", text: "A dispatcher confirms or overrides with a reason code before a printable, hash-audited ER card is generated.", icon: FileOutput },
];

export default function CommandCenterPage() {
  const router = useRouter();
  const [hospitals, setHospitals] = useState<HospitalType[]>([]);
  useEffect(() => {
    fetch("/api/hospitals").then((response) => response.json()).then((body) => setHospitals(body.hospitals ?? [])).catch(() => setHospitals([]));
    if (new URLSearchParams(window.location.search).get("demo") === "intake") router.replace("/dispatcher?demo=intake");
  }, [router]);

  return (
    <div className="overflow-hidden">
      <section className="relative mx-auto grid max-w-[1600px] items-center gap-10 px-5 pb-16 pt-12 lg:px-8 lg:pb-24 lg:pt-20 xl:grid-cols-[0.88fr_1.12fr]">
        <div className="pointer-events-none absolute left-[-12rem] top-10 h-96 w-96 rounded-full bg-cyan/[0.055] blur-[100px]" />
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="relative">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan/25 bg-cyan/[0.055] px-3 py-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-cyan"><Sparkles className="h-3.5 w-3.5" />Odisha · NH-16 · 108 decision-support PoC</div>
          <h1 className="max-w-3xl text-5xl font-black leading-[0.98] tracking-[-0.055em] text-white sm:text-6xl lg:text-7xl">Make the next<br />receiving decision<br /><span className="text-glow text-cyan">visible.</span></h1>
          <p className="mt-7 max-w-xl text-base leading-7 text-slate-400 sm:text-lg">CRASHRIGHT AI turns a three-path bystander intake into probable capability needs, transparent hospital scores, and a human-confirmed ER handoff for the Bhubaneswar–Cuttack–Khordha–Tangi corridor.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/dispatcher" className="btn-primary px-5 py-3.5">Open dispatcher cockpit<ArrowRight className="h-4 w-4" /></Link><Link href="/simulation?demo=run" className="btn-secondary px-5 py-3.5"><FlaskConical className="h-4 w-4" />Run simulated benchmark</Link></div>
          <div className="mt-7 flex items-start gap-2 max-w-xl rounded-xl border border-amber/20 bg-amber/[0.035] p-3 text-xs leading-5 text-amber-100/70"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber" /><span>{MANDATORY_BANNER} Not a dispatch replacement.</span></div>
        </motion.div>
        <motion.div initial={{ opacity: 0, scale: 0.97, x: 20 }} animate={{ opacity: 1, scale: 1, x: 0 }} transition={{ duration: 0.8, delay: 0.12 }} className="relative">
          <div className="absolute -inset-8 -z-10 rounded-full bg-cyan/[0.04] blur-3xl" />
          <CorridorMap hospitals={hospitals} origin={null} />
          <div className="mt-3 flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-slate-600"><span>{hospitals.length || "8"} geographic seeds · live TTL colour after sync</span><span>{CAPABILITY_SEED_NOTICE}</span></div>
        </motion.div>
      </section>

      <section className="border-y border-slate-800/70 bg-slate-950/35">
        <div className="mx-auto grid max-w-[1600px] grid-cols-2 lg:grid-cols-4">
          {[{ value: "03", label: "Intake paths", note: "web · SMS · operator" }, { value: "08", label: "Hospital seeds", note: "public geographic approximations" }, { value: "08", label: "TTL fields", note: "per-capability freshness" }, { value: "01", label: "Human confirmation", note: "or audited reason-coded override" }].map((item, index) => <motion.div key={item.label} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.08 }} className="border-b border-r border-slate-800/70 p-6 last:border-r-0 lg:border-b-0 lg:p-8"><span className="numeric text-4xl font-black text-white">{item.value}</span><span className="mt-2 block text-sm font-semibold text-slate-300">{item.label}</span><span className="mt-1 block font-mono text-[9px] uppercase tracking-wider text-slate-600">{item.note}</span></motion.div>)}
        </div>
      </section>

      <section className="mx-auto max-w-[1600px] px-5 py-20 lg:px-8 lg:py-28">
        <div className="max-w-2xl"><p className="eyebrow">Operational pipeline</p><h2 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-5xl">From signal to signed handoff.</h2><p className="muted mt-4 max-w-xl">Every transformation is inspectable. Every uncertainty remains attached to the decision.</p></div>
        <div className="relative mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="absolute left-0 right-0 top-9 hidden h-px bg-gradient-to-r from-cyan/40 via-magenta/30 to-emerald/40 xl:block" />
          {steps.map((step, index) => {
            const Icon = step.icon;
            return <motion.article key={step.number} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ delay: index * 0.1 }} className="glass relative p-6"><div className="relative z-10 flex items-center justify-between"><span className="grid h-12 w-12 place-items-center rounded-xl border border-cyan/30 bg-[#0a0f1c] text-cyan shadow-glow"><Icon className="h-5 w-5" /></span><span className="numeric text-xs text-slate-600">{step.number}</span></div><h3 className="mt-6 text-lg font-bold text-slate-100">{step.title}</h3><p className="mt-3 text-sm leading-6 text-slate-500">{step.text}</p></motion.article>;
          })}
        </div>
      </section>

      <section className="border-y border-slate-800/70 bg-slate-950/30">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-5 py-20 lg:grid-cols-2 lg:px-8 lg:py-24">
          <motion.div initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="glass p-6 sm:p-8"><p className="eyebrow">Transparent by construction</p><h2 className="mt-3 text-2xl font-bold text-white">The score never hides its arithmetic.</h2><div className="mt-6 rounded-xl border border-cyan/20 bg-[#030911] p-5 font-mono text-xs leading-7"><p><span className="text-magenta">total_cost</span> = <span className="text-cyan">travel_min</span></p><p>＋ <span className="text-magenta">min(mismatch_penalty, 50)</span></p><p>＋ <span className="text-amber">min(staleness_penalty, 30)</span></p><div className="my-4 h-px bg-slate-800" /><p className="text-slate-500">// critical HIGH unavailable: +25, not +18 +25</p><p className="text-slate-500">// expired: treated as unavailable + TTL penalty</p><p className="text-slate-500">// unknown: flagged; never silently imputed</p></div><Link href="/evidence" className="btn-secondary mt-6">Inspect assumptions and attacks<ArrowRight className="h-4 w-4" /></Link></motion.div>
          <motion.div initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="glass p-6 sm:p-8"><p className="eyebrow">Evidence before assertion</p><h2 className="mt-3 text-2xl font-bold text-white">A PoC with visible limits.</h2><ul className="mt-6 space-y-4">{["Synthetic hospital capability fields require direct verification.", "MoRTH burden values remain blank until exact official citations are inserted.", "DPDP Act and rules status requires qualified legal review.", "The 100-case run is simulated software evidence, not clinical validation.", "Memory fallback is ephemeral; hash chaining is tamper evidence, not tamper-proof storage."].map((item) => <li key={item} className="flex items-start gap-3 text-sm leading-6 text-slate-400"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald" />{item}</li>)}</ul><div className="mt-6 flex flex-wrap gap-2"><Link href="/audit" className="btn-secondary"><Braces className="h-4 w-4" />Verify audit chain</Link></div></motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-[1600px] px-5 py-20 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Guided demonstration</p><h2 className="mt-3 text-3xl font-black text-white">Three deep links. One inspectable system.</h2></div><Hospital className="h-8 w-8 text-slate-700" /></div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">{[{ href: "/?demo=intake", label: "01 / Prefilled intake", text: "Open a known high-energy scenario with explicit evidence and an approximate origin." }, { href: "/dispatcher?demo=staleFlip", label: "02 / Live stale-CT flip", text: "Auto-rank, expire the nearest CT record after two seconds, and inspect the reorder." }, { href: "/simulation?demo=run", label: "03 / Deterministic benchmark", text: "Run seed 108 and download the complete synthetic case table and metric definitions." }].map((item) => <Link key={item.href} href={item.href} className="group glass p-6 transition hover:-translate-y-1 hover:border-cyan/40"><span className="font-mono text-[10px] uppercase tracking-wider text-cyan">{item.label}</span><p className="mt-4 text-sm leading-6 text-slate-400">{item.text}</p><ArrowRight className="mt-5 h-5 w-5 text-slate-600 transition group-hover:translate-x-1 group-hover:text-cyan" /></Link>)}</div>
      </section>
    </div>
  );
}
