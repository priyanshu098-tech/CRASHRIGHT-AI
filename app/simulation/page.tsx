import type { Metadata } from "next";
import SimulationPanel from "@/components/SimulationPanel";

export const metadata: Metadata = { title: "Simulated 100-case benchmark" };

export default function SimulationPage() {
  return <div className="mx-auto max-w-[1600px] px-4 py-8 lg:px-7"><div className="mb-6"><p className="eyebrow">Simulation / reproducible software evidence</p><h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">100-case deterministic benchmark</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">Compare routing policies inside a synthetic model. This page does not contain patient outcomes, clinical validation, or a measured intervention effect.</p></div><SimulationPanel /></div>;
}
