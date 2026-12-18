import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Banner from "@/components/Banner";
import CommandBar from "@/components/CommandBar";
import { MANDATORY_BANNER } from "@/lib/constants";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CRASHRIGHT AI — NH-16 Dispatch Decision Support", template: "%s · CRASHRIGHT AI" },
  description: "Transparent 108 dispatcher decision-support PoC for the NH-16 Odisha corridor. Synthetic capability seeds; human confirmation required.",
  applicationName: "CRASHRIGHT AI",
};

export const viewport: Viewport = { themeColor: "#05070d", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a href="#main-content" className="fixed left-3 top-3 z-[100] -translate-y-20 rounded bg-cyan px-3 py-2 text-sm font-bold text-slate-950 focus:translate-y-0">Skip to content</a>
        <CommandBar />
        <Banner />
        <main id="main-content">{children}</main>
        <footer className="no-print border-t border-slate-800/70 px-5 py-7 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-600">CRASHRIGHT AI · Proof of concept · No clinical validation</p>
          <p className="mx-auto mt-2 max-w-2xl text-xs leading-5 text-slate-600">{MANDATORY_BANNER} Hospital capability fields are synthetic PoC seed data — verify with hospital.</p>
        </footer>
      </body>
    </html>
  );
}
