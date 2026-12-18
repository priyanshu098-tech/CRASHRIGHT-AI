"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Bike, BusFront, CarFront, Check, Crosshair, FileInput, Headphones, Languages, MapPin, PersonStanding, Send, Shapes, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { CORRIDOR_POINTS } from "@/lib/constants";
import type { AgeBand, CriticalInput, HelmetStatus, IntakeInput, IntakeSource, Mechanism, TriState } from "@/lib/types";

const mechanismOptions: { value: Mechanism; label: string; odia: string; icon: typeof Bike }[] = [
  { value: "two_wheeler", label: "Two-wheeler", odia: "ଦୁଇ ଚକିଆ ଯାନ", icon: Bike },
  { value: "car_jeep", label: "Car / jeep", odia: "କାର / ଜିପ", icon: CarFront },
  { value: "bus_truck", label: "Bus / truck", odia: "ବସ / ଟ୍ରକ", icon: BusFront },
  { value: "pedestrian_hit", label: "Pedestrian hit", odia: "ପଥଚାରୀ ଧକ୍କା", icon: PersonStanding },
  { value: "other", label: "Other", odia: "ଅନ୍ୟାନ୍ୟ", icon: Shapes },
];

const criticalFields: { key: keyof Omit<CriticalInput, "none">; label: string; odia: string }[] = [
  { key: "responding", label: "Responding", odia: "ପ୍ରତିକ୍ରିୟା", },
  { key: "heavy_bleeding", label: "Heavy bleeding", odia: "ଅଧିକ ରକ୍ତସ୍ରାବ" },
  { key: "trapped", label: "Trapped", odia: "ଫସିଛି" },
  { key: "fire", label: "Fire", odia: "ଅଗ୍ନିକାଣ୍ଡ" },
];

const odia = {
  intake: "ପ୍ରାଥମିକ ସୂଚନା",
  mechanism: "ଦୁର୍ଘटनା ପ୍ରକାର",
  critical: "ଗୁରୁତର ସଙ୍କେତ",
  count: "ଆହତ ସଂଖ୍ୟା",
  location: "ସ୍ଥାନ",
  submit: "ଘଟଣା ସୃଷ୍ଟି କରନ୍ତୁ",
};

interface SmsPreview {
  ok: boolean;
  mechanism?: Mechanism;
  critical?: CriticalInput;
  injured_count?: 1 | 2 | 3;
  age_band?: AgeBand;
  helmet_status?: HelmetStatus;
  missing_evidence?: string[];
  error?: string;
}

export default function BystanderIntake({ onSubmit, submitting, demoPrefill = false, onLocation }: {
  onSubmit: (input: IntakeInput, source: IntakeSource) => Promise<void>;
  submitting: boolean;
  demoPrefill?: boolean;
  onLocation?: (location: IntakeInput["location"]) => void;
}) {
  const [tab, setTab] = useState<IntakeSource>("web");
  const [mechanism, setMechanism] = useState<Mechanism>("two_wheeler");
  const [critical, setCritical] = useState<CriticalInput>({ responding: "unknown", heavy_bleeding: "unknown", trapped: "unknown", fire: "unknown", none: false });
  const [count, setCount] = useState<1 | 2 | 3>(1);
  const [ageBand, setAgeBand] = useState<AgeBand>("unknown");
  const [helmet, setHelmet] = useState<HelmetStatus>("unknown");
  const [location, setLocation] = useState<IntakeInput["location"]>({ lat: 20.25, lon: 85.82, landmark: "Bhubaneswar corridor — approximate PoC origin" });
  const [language, setLanguage] = useState<"en" | "odia">("en");
  const [smsText, setSmsText] = useState("1 2 3");
  const [smsPreview, setSmsPreview] = useState<SmsPreview | null>(null);
  const [scriptOpen, setScriptOpen] = useState(false);
  const [localError, setLocalError] = useState("");
  const [locating, setLocating] = useState(false);

  const updateLocation = (next: IntakeInput["location"]) => {
    setLocation(next);
    onLocation?.(next);
  };

  useEffect(() => {
    if (!demoPrefill) return;
    setMechanism("car_jeep");
    setCritical({ responding: true, heavy_bleeding: false, trapped: false, fire: false, none: false });
    setCount(1);
    setAgeBand("adult");
    setHelmet("unknown");
    updateLocation({ lat: 20.2286, lon: 85.8289, landmark: "AIIMS geographic seed — synthetic demo origin" });
    setTab("web");
  }, [demoPrefill]); // eslint-disable-line react-hooks/exhaustive-deps

  const setTri = (key: keyof Omit<CriticalInput, "none">, value: TriState) => setCritical((current) => ({ ...current, [key]: value, none: false }));
  const setNone = () => setCritical((current) => current.none ? { ...current, none: false } : { responding: false, heavy_bleeding: false, trapped: false, fire: false, none: true });
  const currentInput = (): IntakeInput => ({ mechanism, critical, injured_count: count, age_band: ageBand, helmet_status: helmet, location });

  const locate = () => {
    setLocalError("");
    if (!navigator.geolocation) { setLocalError("Geolocation is unavailable. Select an approximate corridor origin instead."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition((position) => {
      updateLocation({ lat: position.coords.latitude, lon: position.coords.longitude, landmark: "GPS origin — dispatcher confirmation required" });
      setLocating(false);
    }, () => {
      setLocalError("Location permission was not available. No location was transmitted by this button.");
      setLocating(false);
    }, { timeout: 8000, maximumAge: 60000 });
  };

  const parsePreview = async () => {
    setLocalError("");
    try {
      const response = await fetch("/api/sms-parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: smsText }) });
      const result = await response.json() as SmsPreview;
      setSmsPreview(result);
      if (!response.ok) setLocalError(result.error ?? "SMS parse failed");
    } catch {
      setLocalError("SMS parser is unavailable. The deterministic local grammar remains documented in Evidence.");
    }
  };

  const submitSms = async () => {
    if (!smsPreview?.ok || !smsPreview.critical || !smsPreview.mechanism || !smsPreview.injured_count) { setLocalError("Preview a valid numeric reply before creating the incident."); return; }
    await onSubmit({
      mechanism: smsPreview.mechanism,
      critical: smsPreview.critical,
      injured_count: smsPreview.injured_count,
      age_band: smsPreview.age_band ?? "unknown",
      helmet_status: smsPreview.helmet_status ?? "unknown",
      location,
    }, "sms");
  };

  const renderTaps = (source: "web" | "operator") => (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 flex w-full items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400"><span>01 / {language === "odia" ? odia.mechanism : "Mechanism"}</span><span className="text-slate-600">one tap</span></legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {mechanismOptions.map((option) => {
            const Icon = option.icon;
            const selected = mechanism === option.value;
            return <button key={option.value} type="button" aria-pressed={selected} onClick={() => setMechanism(option.value)} className={`relative flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border p-2 text-center transition ${selected ? "border-cyan bg-cyan/10 text-cyan shadow-glow" : "border-slate-700/60 bg-slate-950/50 text-slate-400 hover:border-slate-500 hover:text-slate-200"}`}>
              <Icon className="h-5 w-5" /><span className="text-[10px] font-semibold leading-3">{language === "odia" ? option.odia : option.label}</span>{selected && <span className="absolute right-1.5 top-1.5"><Check className="h-3 w-3" /></span>}
            </button>;
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 flex w-full items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400"><span>02 / {language === "odia" ? odia.critical : "Critical observations"}</span><span className="text-slate-600">unknown is explicit</span></legend>
        <div className="space-y-2">
          {criticalFields.map((field) => <div key={field.key} className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-lg border border-slate-800/80 bg-slate-950/40 p-2.5">
            <span className="pl-1 text-xs text-slate-300">{language === "odia" ? field.odia : field.label}</span>
            <div className="flex rounded-lg bg-slate-900 p-1">{(["yes", "no", "unknown"] as const).map((label) => {
              const value: TriState = label === "yes" ? true : label === "no" ? false : "unknown";
              const selected = critical[field.key] === value;
              return <button key={label} type="button" aria-pressed={selected} onClick={() => setTri(field.key, value)} className={`rounded-md px-2.5 py-1.5 font-mono text-[9px] uppercase transition ${selected ? label === "yes" ? "bg-crimson/20 text-crimson" : label === "no" ? "bg-emerald/15 text-emerald" : "bg-amber/15 text-amber" : "text-slate-500 hover:text-slate-300"}`}>{label}</button>;
            })}</div>
          </div>)}
        </div>
        <button type="button" aria-pressed={critical.none} onClick={setNone} className={`mt-2 w-full rounded-lg border px-3 py-2 text-xs font-semibold transition ${critical.none ? "border-emerald/40 bg-emerald/10 text-emerald" : "border-slate-700/60 text-slate-400 hover:text-slate-200"}`}>None of these observed {critical.none && "· selected"}</button>
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">03 / {language === "odia" ? odia.count : "Injured count"}</legend>
        <div className="grid grid-cols-3 gap-2">{([1, 2, 3] as const).map((value) => <button key={value} type="button" aria-pressed={count === value} onClick={() => setCount(value)} className={`rounded-xl border py-3 text-center transition ${count === value ? "border-magenta/60 bg-magenta/10 text-magenta" : "border-slate-700/60 bg-slate-950/50 text-slate-400"}`}><span className="numeric block text-xl font-bold">{value === 3 ? "3+" : value}</span><span className="micro mt-1 block">{value === 3 ? "mass-casualty flag" : "injured"}</span></button>)}</div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-slate-400">Age band<select className="input-dark mt-2" value={ageBand} onChange={(event) => setAgeBand(event.target.value as AgeBand)}><option value="unknown">Unknown</option><option value="adult">Adult</option><option value="child">Child</option><option value="older">Older</option></select></label>
        <label className="text-xs text-slate-400">Helmet status {mechanism !== "two_wheeler" && <span className="text-slate-600">(two-wheeler only)</span>}<select className="input-dark mt-2" value={helmet} disabled={mechanism !== "two_wheeler"} onChange={(event) => setHelmet(event.target.value as HelmetStatus)}><option value="unknown">Unknown</option><option value="yes">Yes</option><option value="no">No</option></select></label>
      </div>
      <button type="button" disabled={submitting} onClick={() => onSubmit(currentInput(), source)} className="btn-primary w-full py-3.5"><Send className="h-4 w-4" />{submitting ? "Creating random incident ID…" : language === "odia" ? odia.submit : source === "operator" ? "Create operator-assisted intake" : "Create intake + classify needs"}</button>
    </div>
  );

  return (
    <section className="glass overflow-hidden" aria-labelledby="intake-title">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-700/40 p-5">
        <div><p className="eyebrow">Intake / three paths</p><h2 id="intake-title" className="section-title">{language === "odia" ? odia.intake : "Bystander to dispatcher"}</h2><p className="mt-1 text-xs text-slate-500">No names, phone numbers, photos, or plate numbers.</p></div>
        <button type="button" onClick={() => setLanguage((value) => value === "en" ? "odia" : "en")} className="btn-ghost border border-slate-700/60 text-[10px]"><Languages className="h-3.5 w-3.5" />{language === "en" ? "EN / Odia" : "Odia / EN"}</button>
      </div>
      {language === "odia" && <p className="border-b border-amber/20 bg-amber/5 px-5 py-2 text-[10px] leading-4 text-amber">Odia machine-drafted label — qualified translation and medical review pending.</p>}
      <div className="grid grid-cols-3 border-b border-slate-700/40 bg-slate-950/40 p-2" role="tablist" aria-label="Intake path">
        {([{ id: "web", label: "Web 3-Tap", icon: FileInput }, { id: "sms", label: "SMS Numeric", icon: Smartphone }, { id: "operator", label: "Operator", icon: Headphones }] as const).map((item) => {
          const Icon = item.icon;
          return <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => { setTab(item.id); setLocalError(""); }} className={`relative flex items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-[10px] font-semibold transition sm:text-xs ${tab === item.id ? "bg-cyan/10 text-cyan" : "text-slate-500 hover:text-slate-300"}`}><Icon className="h-4 w-4" />{item.label}{tab === item.id && <motion.span layoutId="intake-tab" className="absolute inset-x-3 bottom-0 h-0.5 bg-cyan" />}</button>;
        })}
      </div>
      <div className="p-5">
        <div className="mb-5 rounded-xl border border-slate-700/50 bg-slate-950/50 p-3.5">
          <div className="flex items-center justify-between gap-3"><label htmlFor="landmark" className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400"><MapPin className="h-3.5 w-3.5 text-cyan" />{language === "odia" ? odia.location : "Origin / landmark"}</label><button type="button" onClick={locate} disabled={locating} className="btn-ghost px-2 py-1 text-[10px] text-cyan"><Crosshair className="h-3.5 w-3.5" />{locating ? "Locating…" : "Use GPS"}</button></div>
          <input id="landmark" className="input-dark mt-2" value={location.landmark ?? ""} onChange={(event) => updateLocation({ ...location, landmark: event.target.value })} placeholder="Corridor landmark only — no personal details" maxLength={120} />
          <div className="mt-2 flex flex-wrap gap-1.5">{CORRIDOR_POINTS.map((point) => <button key={point.name} type="button" onClick={() => updateLocation({ lat: point.lat, lon: point.lon, landmark: `${point.name} corridor — approximate PoC origin` })} className="rounded-full border border-slate-700/60 px-2.5 py-1 font-mono text-[9px] text-slate-500 hover:border-cyan/40 hover:text-cyan">{point.name}</button>)}</div>
          <p className="numeric mt-2 text-[9px] text-slate-600">{location.lat !== undefined && location.lon !== undefined ? `${location.lat.toFixed(5)}, ${location.lon.toFixed(5)} · approximate until dispatcher confirms` : "Coordinates required before ranking"}</p>
        </div>
        {localError && <p role="alert" className="mb-4 rounded-lg border border-crimson/30 bg-crimson/5 p-3 text-xs leading-5 text-crimson">{localError}</p>}
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
            {tab === "web" && renderTaps("web")}
            {tab === "operator" && <div className="space-y-5">
              <div className="rounded-xl border border-amber/30 bg-amber/[0.04] p-4"><button type="button" onClick={() => setScriptOpen((value) => !value)} className="flex w-full items-center justify-between text-left"><span><span className="block text-xs font-semibold text-amber">Operator call-script placeholder</span><span className="mt-1 block font-mono text-[9px] uppercase tracking-wider text-amber/60">NOT APPROVED — pending medical director sign-off</span></span><span className="font-mono text-xs text-amber">{scriptOpen ? "−" : "+"}</span></button>{scriptOpen && <ol className="mt-4 list-decimal space-y-2 pl-5 text-xs leading-5 text-slate-400"><li>Confirm the NH-16 corridor landmark without requesting identity details.</li><li>Ask the mechanism and injured count; read the selection back.</li><li>Ask each critical observation and preserve unknown when unanswered.</li><li>State that this is decision support, not a diagnosis or dispatch replacement.</li></ol>}</div>
              {renderTaps("operator")}
            </div>}
            {tab === "sms" && <div className="space-y-4">
              <div className="rounded-xl border border-cyan/20 bg-cyan/[0.035] p-4"><p className="text-xs font-semibold text-cyan">Synthetic reply simulator</p><p className="mt-1 text-xs leading-5 text-slate-500">No SMS is sent. This is not a live 108 gateway or an approved operational protocol.</p></div>
              <label className="block text-xs text-slate-400">Numeric reply<textarea className="input-dark numeric mt-2 min-h-24" value={smsText} onChange={(event) => { setSmsText(event.target.value); setSmsPreview(null); }} placeholder="1 2 3" /></label>
              <button type="button" onClick={parsePreview} className="btn-secondary w-full"><Smartphone className="h-4 w-4" />Preview parser</button>
              {smsPreview && <div className={`rounded-xl border p-4 ${smsPreview.ok ? "border-emerald/25 bg-emerald/[0.035]" : "border-crimson/25 bg-crimson/[0.035]"}`}><p className={`font-mono text-[10px] font-bold uppercase tracking-wider ${smsPreview.ok ? "text-emerald" : "text-crimson"}`}>{smsPreview.ok ? "Parsed preview" : "Parse error"}</p>{smsPreview.ok ? <dl className="mt-3 grid grid-cols-2 gap-3 text-xs"><div><dt className="micro">Mechanism</dt><dd className="mt-1 text-slate-200">{smsPreview.mechanism}</dd></div><div><dt className="micro">Responding</dt><dd className="mt-1 text-slate-200">{String(smsPreview.critical?.responding)}</dd></div><div><dt className="micro">Injured count</dt><dd className="mt-1 text-slate-200">{smsPreview.injured_count === 3 ? "3+" : smsPreview.injured_count}</dd></div><div><dt className="micro">Missing flags</dt><dd className="mt-1 text-amber">{smsPreview.missing_evidence?.length ?? 0}</dd></div></dl> : <p className="mt-2 text-xs text-crimson">{smsPreview.error}</p>}</div>}
              <div className="rounded-lg bg-slate-950/60 p-3 font-mono text-[9px] leading-5 text-slate-500">GRAMMAR · mechanism 1–5; responding 1=yes/2=no/3=unknown; count 1/2/3; optional bleeding, trapped, fire, age, helmet.</div>
              <button type="button" disabled={submitting || !smsPreview?.ok} onClick={submitSms} className="btn-primary w-full py-3.5"><Send className="h-4 w-4" />Create SMS-source intake</button>
            </div>}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
