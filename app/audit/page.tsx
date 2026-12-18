import type { Metadata } from "next";
import { Braces } from "lucide-react";
import AuditChainViewer from "@/components/AuditChainViewer";

export const metadata: Metadata = { title: "Audit chain" };

export default function AuditPage() {
  return <div className="mx-auto max-w-[1600px] px-4 py-8 lg:px-7"><div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Accountability / append-only events</p><h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">Audit chain viewer</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Recompute each SHA-256 hash from the genesis event. Incident filters never hide a break elsewhere in the global chain.</p></div><Braces className="h-9 w-9 text-slate-700" /></div><AuditChainViewer /><div className="mt-5 grid gap-4 md:grid-cols-3">{[{ title: "Canonical input", text: "Sorted object keys, no spaces, with seq, timestamp, incident ID, and type bound into every hash." }, { title: "Append-only interface", text: "The application exposes no audit update or delete operation. SQL also includes an append-only trigger." }, { title: "Honest security boundary", text: "Tamper evidence is not tamper prevention. Production needs identity, access control, retention, replication, and anchoring." }].map((item) => <div key={item.title} className="glass-subtle p-4"><h2 className="text-sm font-semibold text-slate-200">{item.title}</h2><p className="mt-2 text-xs leading-5 text-slate-500">{item.text}</p></div>)}</div></div>;
}
