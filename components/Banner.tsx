import { ShieldAlert } from "lucide-react";
import { MANDATORY_BANNER } from "@/lib/constants";

export default function Banner({ compact = false }: { compact?: boolean }) {
  return (
    <div className="relative z-40 border-b border-amber/20 bg-amber/[0.055] px-4 py-2 text-amber-100">
      <div className="mx-auto flex max-w-[1600px] items-center justify-center gap-2 text-center">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber" aria-hidden="true" />
        <p className={`${compact ? "text-[10px]" : "text-xs"} font-semibold tracking-wide`}>{MANDATORY_BANNER}</p>
        {!compact && <span className="ml-3 hidden font-mono text-[9px] uppercase tracking-widest text-amber/60 md:inline">Synthetic capability seeds · human confirmation required</span>}
      </div>
    </div>
  );
}
