"use client";

import { Activity, Database, FileCheck2, Radio, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import BystanderIntake from "@/components/BystanderIntake";
import CorridorMap from "@/components/CorridorMap";
import HospitalMatrix from "@/components/HospitalMatrix";
import NeedsPanel from "@/components/NeedsPanel";
import RankingPanel from "@/components/RankingPanel";
import Toast, { type ToastMessage } from "@/components/Toast";
import { CAPABILITY_SEED_NOTICE } from "@/lib/constants";
import type { HandoffPayload, Hospital, IntakeInput, IntakeSource, Need, RankingResult } from "@/lib/types";

const DEMO_INPUT: IntakeInput = {
  mechanism: "car_jeep",
  critical: { responding: true, heavy_bleeding: false, trapped: false, fire: false, none: false },
  injured_count: 1,
  age_band: "adult",
  helmet_status: "unknown",
  location: { lat: 20.2286, lon: 85.8289, landmark: "AIIMS geographic seed — synthetic demo origin" },
};

export default function DispatcherPage() {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [incidentId, setIncidentId] = useState<string | null>(null);
  const [needs, setNeeds] = useState<Need[]>([]);
  const [missingEvidence, setMissingEvidence] = useState<string[]>([]);
  const [massCasualty, setMassCasualty] = useState(false);
  const [origin, setOrigin] = useState<{ lat: number; lon: number } | null>({ lat: 20.25, lon: 85.82 });
  const [ranking, setRanking] = useState<RankingResult | null>(null);
  const [selectedHospital, setSelectedHospital] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [matrixRefreshing, setMatrixRefreshing] = useState(false);
  const [store, setStore] = useState<"memory" | "supabase" | "loading">("loading");
  const [demoPrefill, setDemoPrefill] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const demoStarted = useRef(false);

  const notify = (type: ToastMessage["type"], message: string) => setToast({ id: Date.now(), type, message });
  const pulse = () => window.dispatchEvent(new Event("crashright:pulse"));

  async function loadHospitals(): Promise<void> {
    setMatrixRefreshing(true);
    try {
      const response = await fetch("/api/hospitals", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Hospital matrix unavailable");
      setHospitals(body.hospitals ?? []);
      setStore(body.store ?? "memory");
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Hospital matrix unavailable");
    } finally {
      setMatrixRefreshing(false);
    }
  }

  async function createIntake(input: IntakeInput, source: IntakeSource): Promise<string | null> {
    setSubmitting(true);
    try {
      const response = await fetch("/api/intake", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...input, source }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Intake failed");
      setIncidentId(body.incident_id);
      setNeeds(body.needs ?? []);
      setMissingEvidence(body.missing_evidence ?? []);
      setMassCasualty(body.mass_casualty ?? false);
      setRanking(null);
      setSelectedHospital(null);
      if (input.location.lat !== undefined && input.location.lon !== undefined) setOrigin({ lat: input.location.lat, lon: input.location.lon });
      pulse();
      notify("success", `Incident ${body.incident_id} created. ${body.needs?.length ?? 0} probable needs classified; audit intake event appended.`);
      return body.incident_id as string;
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Intake failed");
      return null;
    } finally {
      setSubmitting(false);
    }
  }

  async function rankIncident(idOverride?: string, originOverride?: { lat: number; lon: number }): Promise<RankingResult | null> {
    const id = idOverride ?? incidentId;
    const currentOrigin = originOverride ?? origin;
    if (!id || !currentOrigin) { notify("error", "An incident and coordinates are required before ranking."); return null; }
    setRankingLoading(true);
    try {
      const response = await fetch("/api/route/rank", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ incident_id: id, origin_lat: currentOrigin.lat, origin_lon: currentOrigin.lon }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Ranking failed");
      const result = body as RankingResult;
      setRanking(result);
      setSelectedHospital(result.recommended_hospital_id);
      pulse();
      notify("info", `Ranking refreshed using ${result.travel_source}. ${result.ranked.length} ranked and ${result.blocked.length} blocked options.`);
      return result;
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Ranking failed");
      return null;
    } finally {
      setRankingLoading(false);
    }
  }

  useEffect(() => {
    loadHospitals();
    const demo = new URLSearchParams(window.location.search).get("demo");
    if (demo === "intake" || demo === "staleFlip") setDemoPrefill(true);
    if (demo === "staleFlip" && !demoStarted.current) {
      demoStarted.current = true;
      setDemoRunning(true);
      const run = async () => {
        const id = await createIntake(DEMO_INPUT, "web");
        if (!id) { setDemoRunning(false); return; }
        const demoOrigin = { lat: DEMO_INPUT.location.lat!, lon: DEMO_INPUT.location.lon! };
        const first = await rankIncident(id, demoOrigin);
        if (!first) { setDemoRunning(false); return; }
        notify("info", "Guided demo: nearest CT will expire in two seconds. Watch the score rows and rank order.");
        window.setTimeout(async () => {
          const nearest = [...first.ranked, ...first.blocked].sort((a, b) => a.travel_min - b.travel_min)[0];
          if (!nearest) { setDemoRunning(false); return; }
          try {
            const response = await fetch("/api/demo/expire", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hospital_id: nearest.hospital_id, service: "CT", age_minutes: 241 }) });
            if (!response.ok) throw new Error("Automatic CT expiry failed");
            await loadHospitals();
            const next = await rankIncident(id, demoOrigin);
            if (next) notify("info", `Stale-CT demo complete: recommendation changed from ${first.recommended_hospital_id} to ${next.recommended_hospital_id}. Re-verify CT to reverse the demonstration.`);
          } catch (error) {
            notify("error", error instanceof Error ? error.message : "Automatic CT expiry failed");
          } finally {
            setDemoRunning(false);
          }
        }, 2000);
      };
      run();
    }
  }, []); // Deep-link demo is intentionally executed once on mount.

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleLocation = (location: IntakeInput["location"]) => {
    if (location.lat !== undefined && location.lon !== undefined) {
      setOrigin({ lat: location.lat, lon: location.lon });
      setRanking(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 lg:px-7 lg:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><div className="flex items-center gap-2"><p className="eyebrow">Live cockpit / NH-16</p>{demoRunning && <span className="chip border-magenta/40 bg-magenta/10 text-magenta">Guided stale-flip running</span>}</div><h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">Dispatcher decision cockpit</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Classify probable needs, inspect every scoring assumption, then confirm or override. The interface never auto-dispatches.</p></div>
        <div className="flex flex-wrap items-center gap-2"><span className={`chip ${store === "supabase" ? "border-emerald/30 bg-emerald/5 text-emerald" : "border-amber/30 bg-amber/5 text-amber"}`}><Database className="h-3 w-3" />{store === "loading" ? "Store sync" : `${store} store`}</span>{incidentId && <span className="chip max-w-full border-cyan/30 bg-cyan/5 text-cyan"><FileCheck2 className="h-3 w-3 shrink-0" /><span className="truncate">{incidentId}</span></span>}<Link href="/evidence" className="btn-secondary px-3 py-2 text-xs"><ShieldAlert className="h-3.5 w-3.5" />Safety + evidence</Link></div>
      </div>
      {store === "memory" && <div className="mb-6 flex items-start gap-2 rounded-xl border border-amber/20 bg-amber/[0.035] p-3 text-xs leading-5 text-amber-100/70"><Database className="mt-0.5 h-4 w-4 shrink-0" />Memory fallback is active. Demo data is deterministic but ephemeral and may reset across serverless requests. {CAPABILITY_SEED_NOTICE}.</div>}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{[{ label: "Incident state", value: ranking ? "Ranked" : incidentId ? "Intake" : "Waiting", icon: Radio, color: "text-cyan" }, { label: "Probable needs", value: needs.length, icon: Activity, color: "text-magenta" }, { label: "Missing evidence", value: missingEvidence.length, icon: ShieldAlert, color: "text-amber" }, { label: "Mass-casualty flag", value: massCasualty ? "ACTIVE" : "Not set", icon: FileCheck2, color: massCasualty ? "text-crimson" : "text-emerald" }].map((item) => { const Icon = item.icon; return <div key={item.label} className="glass-subtle flex items-center gap-3 p-4"><Icon className={`h-5 w-5 ${item.color}`} /><div><p className="micro">{item.label}</p><p className={`numeric mt-1 text-lg font-bold ${item.color}`}>{item.value}</p></div></div>; })}</div>

      <div className="grid items-start gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5"><BystanderIntake onSubmit={async (input, source) => { await createIntake(input, source); }} submitting={submitting} demoPrefill={demoPrefill} onLocation={handleLocation} /></div>
        <div className="space-y-6 xl:col-span-7"><NeedsPanel needs={needs} missingEvidence={missingEvidence} massCasualty={massCasualty} /><CorridorMap hospitals={hospitals} ranking={ranking} origin={origin} selectedHospitalId={selectedHospital} onSelect={setSelectedHospital} /></div>
      </div>
      <div className="mt-6"><RankingPanel incidentId={incidentId} origin={origin} hospitals={hospitals} ranking={ranking} loading={rankingLoading} onRank={() => rankIncident()} onHospitalsUpdated={loadHospitals} notify={notify} /></div>
      <div className="mt-6"><HospitalMatrix hospitals={hospitals} onRefresh={loadHospitals} refreshing={matrixRefreshing} /></div>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
