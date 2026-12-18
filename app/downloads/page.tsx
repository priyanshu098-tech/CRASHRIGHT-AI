import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Download, FileCheck2, ShieldCheck } from "lucide-react";
import { DOWNLOAD_FILES } from "@/lib/download-files";

export const metadata: Metadata = {
  title: "Download submission files",
  description: "Download the CRASHRIGHT AI PowerPoint, videos, captions, and submission package.",
};

export default function DownloadsPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
      <Link href="/" className="btn-ghost mb-8 -ml-3"><ArrowLeft className="h-4 w-4" />Back to command center</Link>
      <div className="max-w-2xl">
        <p className="eyebrow">Submission deliverables</p>
        <h1 className="mt-3 text-4xl font-black tracking-tight text-white sm:text-5xl">Download the files.</h1>
        <p className="muted mt-5 text-base leading-7">Use a button below to save a file to your device. The complete package is the quickest option; individual files are available underneath it.</p>
      </div>

      <div className="mt-10 grid gap-4">
        {DOWNLOAD_FILES.map((item, index) => (
          <a
            key={item.file}
            href={`/api/downloads/${encodeURIComponent(item.file)}`}
            download={item.file}
            className={`group flex flex-col gap-5 rounded-2xl border p-5 transition sm:flex-row sm:items-center sm:justify-between sm:p-6 ${index === 0 ? "border-cyan/50 bg-cyan/[0.07] shadow-glow" : "border-slate-700/50 bg-slate-950/50 hover:border-cyan/40"}`}
          >
            <span className="flex min-w-0 items-start gap-4">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${index === 0 ? "border-cyan/40 bg-cyan/10 text-cyan" : "border-slate-700 bg-slate-900 text-slate-400"}`}>
                {index === 0 ? <FileCheck2 className="h-5 w-5" /> : <Download className="h-5 w-5" />}
              </span>
              <span className="min-w-0">
                <span className="block text-base font-bold text-slate-100">{item.label}</span>
                <span className="mt-1 block text-sm leading-6 text-slate-400">{item.detail}</span>
                <span className="mt-2 block break-all font-mono text-[10px] text-slate-600">{item.file}</span>
              </span>
            </span>
            <span className={index === 0 ? "btn-primary shrink-0" : "btn-secondary shrink-0"}>
              <Download className="h-4 w-4" />Download
            </span>
          </a>
        ))}
      </div>

      <div className="mt-8 flex items-start gap-3 rounded-xl border border-amber/20 bg-amber/[0.035] p-4 text-xs leading-6 text-amber-100/70">
        <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-amber" />
        <p>Decision support. Not a diagnosis. ER team to assess on arrival. Hospital capability fields and benchmark results are synthetic PoC material, not clinical validation.</p>
      </div>
    </div>
  );
}
