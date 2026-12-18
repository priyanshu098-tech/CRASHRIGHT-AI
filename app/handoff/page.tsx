import Link from "next/link";
import { redirect } from "next/navigation";
import { listAuditEvents } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function HandoffIndexPage() {
  const events = await listAuditEvents();
  const latest = [...events].reverse().find((event) => event.type === "handoff_generated");
  if (latest) redirect(`/handoff/${encodeURIComponent(latest.incident_id)}`);
  return <div className="mx-auto max-w-2xl px-5 py-20"><section className="glass p-8 text-center"><p className="eyebrow">ER handoff</p><h1 className="mt-3 text-3xl font-black text-white">No handoff has been generated</h1><p className="muted mx-auto mt-4 max-w-md">The latest confirmed incident will open here. A destination must first be ranked and confirmed by a dispatcher.</p><Link href="/dispatcher" className="btn-primary mt-6">Open dispatcher cockpit</Link></section></div>;
}
