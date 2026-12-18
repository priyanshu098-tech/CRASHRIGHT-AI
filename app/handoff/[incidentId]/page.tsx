import type { Metadata } from "next";
import Link from "next/link";
import ErHandoffCard from "@/components/ErHandoffCard";
import { getHandoff } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = { title: "Printable ER handoff" };

export default async function HandoffPage({ params }: { params: Promise<{ incidentId: string }> }) {
  const { incidentId } = await params;
  const handoff = await getHandoff(incidentId);
  return <div className="px-4 py-8 lg:px-7">{handoff ? <ErHandoffCard handoff={handoff} /> : <section className="glass mx-auto max-w-2xl p-8 text-center"><p className="eyebrow">Handoff unavailable</p><h1 className="mt-3 text-2xl font-bold text-white">No confirmed handoff for this incident</h1><p className="muted mx-auto mt-3 max-w-md">Create an intake, rank receiving hospitals, and confirm a destination or provide an override reason code.</p><p className="numeric mt-4 text-xs text-slate-600">{incidentId}</p><Link href="/dispatcher" className="btn-primary mt-6">Return to cockpit</Link></section>}</div>;
}
