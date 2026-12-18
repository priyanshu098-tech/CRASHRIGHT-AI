"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export interface ToastMessage {
  id: number;
  type: "success" | "error" | "info";
  message: string;
}

export default function Toast({ toast, onClose }: { toast: ToastMessage | null; onClose: () => void }) {
  const Icon = toast?.type === "success" ? CheckCircle2 : toast?.type === "error" ? AlertTriangle : Info;
  const color = toast?.type === "success" ? "text-emerald border-emerald/30" : toast?.type === "error" ? "text-crimson border-crimson/30" : "text-cyan border-cyan/30";
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[80] w-[min(92vw,420px)]" aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 30 }} className={`pointer-events-auto flex items-start gap-3 rounded-xl border bg-slate-950/95 p-4 shadow-2xl backdrop-blur-xl ${color}`}>
            <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="flex-1 text-sm leading-5 text-slate-200">{toast.message}</p>
            <button type="button" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-white" aria-label="Dismiss notification"><X className="h-4 w-4" /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
