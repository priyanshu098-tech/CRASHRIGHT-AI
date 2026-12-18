"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Braces, Download, FlaskConical, LayoutDashboard, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import Heartbeat from "./Heartbeat";

const links = [
  { href: "/dispatcher", label: "Cockpit", icon: LayoutDashboard },
  { href: "/handoff", label: "Handoff", icon: ShieldCheck },
  { href: "/audit", label: "Audit", icon: Braces },
  { href: "/simulation", label: "Simulation", icon: FlaskConical },
  { href: "/evidence", label: "Evidence", icon: Activity },
  { href: "/downloads", label: "Downloads", icon: Download },
];

export default function CommandBar() {
  const pathname = usePathname();
  const [time, setTime] = useState("--:--:--.---");
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTime(`${now.toISOString().slice(11, 23)} UTC`);
    };
    update();
    const timer = window.setInterval(update, 47);
    const pulseHandler = () => setPulse((value) => value + 1);
    window.addEventListener("crashright:pulse", pulseHandler);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("crashright:pulse", pulseHandler);
    };
  }, []);

  return (
    <header className="no-print sticky top-0 z-50 border-b border-slate-700/40 bg-[#05070d]/90 backdrop-blur-2xl">
      <div className="mx-auto flex min-h-[72px] max-w-[1600px] items-center gap-5 px-4 py-3 lg:px-7">
        <Link href="/" className="group flex shrink-0 items-center gap-3" aria-label="CRASHRIGHT AI command center">
          <span className="relative grid h-10 w-10 place-items-center rounded-xl border border-cyan/40 bg-cyan/[0.06] shadow-glow">
            <Activity className="h-5 w-5 text-cyan transition-transform group-hover:scale-110" />
            <span key={pulse} className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald animate-pulseSoft" />
          </span>
          <span>
            <span className="block text-sm font-black tracking-[0.16em] text-white">CRASHRIGHT <span className="text-cyan">AI</span></span>
            <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.2em] text-slate-500">108 decision-support cockpit</span>
          </span>
        </Link>
        <div className="hidden min-w-0 flex-1 xl:block">
          <div className="truncate font-mono text-[9px] font-semibold tracking-[0.12em] text-amber">DECISION SUPPORT — HUMAN CONFIRMATION REQUIRED — NOT A DIAGNOSIS</div>
          <div className="mt-2 flex gap-2">
            {["NH-16", "Bhubaneswar", "Cuttack", "Khordha", "Tangi"].map((item, index) => <span key={item} className={`rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider ${index === 0 ? "border-cyan/30 text-cyan" : "border-slate-700/60 text-slate-500"}`}>{item}</span>)}
          </div>
        </div>
        <nav className="custom-scroll ml-auto flex max-w-full items-center gap-1 overflow-x-auto" aria-label="Primary navigation">
          {links.map((link) => {
            const active = pathname === link.href || (link.href !== "/" && pathname.startsWith(`${link.href}/`));
            const Icon = link.icon;
            return <Link key={link.href} href={link.href} className={`relative flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${active ? "bg-cyan/10 text-cyan" : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"}`}>
              <Icon className="h-3.5 w-3.5" />{link.label}
              {active && <span className="absolute inset-x-3 -bottom-[13px] h-px bg-cyan shadow-glow" />}
            </Link>;
          })}
        </nav>
        <div className="hidden shrink-0 flex-col items-end border-l border-slate-700/50 pl-4 2xl:flex">
          <Heartbeat key={pulse} label="SYSTEM PULSE" />
          <span className="numeric mt-1 text-[10px] text-slate-500" suppressHydrationWarning>{time}</span>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-slate-800/60 px-4 py-1.5 2xl:hidden">
        <span className="truncate font-mono text-[8px] tracking-wider text-amber">HUMAN CONFIRMATION REQUIRED · NOT A DIAGNOSIS</span>
        <span className="numeric ml-3 shrink-0 text-[9px] text-slate-500" suppressHydrationWarning>{time}</span>
      </div>
    </header>
  );
}
