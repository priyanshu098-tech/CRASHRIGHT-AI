import type { Service, Strength } from "./types";

export const APP_NAME = "CRASHRIGHT AI";
export const APP_VERSION = "0.1.0-poc";
export const MANDATORY_BANNER = "Decision support. Not a diagnosis. ER team to assess on arrival.";
export const NEED_BANNER = "Probable capability need — to be confirmed by dispatcher / medical officer.";
export const CAPABILITY_SEED_NOTICE = "PoC seed data — verify with hospital";
export const SIMULATION_LABEL = "SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION" as const;
export const MORTH_UNVERIFIED = "UNVERIFIED — insert exact official report edition/table/page/URL before publication";
export const DPDP_UNVERIFIED = "UNVERIFIED — legal review required";
export const GENESIS_HASH = "0".repeat(64);

export const GOLDEN_HOUR_MIN = 60;
export const ROAD_FACTOR = 1.35;
export const FALLBACK_SPEED_KMH = 45;
export const EARTH_RADIUS_KM = 6371.0088;
export const OSRM_TIMEOUT_MS = 2800;

export const CRITICAL_SERVICES = new Set<Service>(["CT", "Neurosurgery", "Burns", "ICU", "TraumaBay"]);
export const SERVICE_TTL: Record<Service, number> = {
  ICU: 30,
  CT: 240,
  Neurosurgery: 1440,
  Burns: 1440,
  BloodBank: 720,
  Orthopaedics: 1440,
  Paediatric: 1440,
  TraumaBay: 720,
};

export const PENALTIES: Record<Strength, number> = { HIGH: 18, MEDIUM: 9, LOW: 4 };
export const CRITICAL_HIGH_PENALTY = 25;
export const UNKNOWN_HIGH_PENALTY = 18;
export const MISMATCH_CAP_MIN = 50;
export const STALENESS_CAP_MIN = 30;
export const EXPIRED_FIELD_PENALTY = 10;
export const UNKNOWN_VERIFIED_AT_PENALTY = 10;

export const OVERRIDE_REASONS = [
  "DISPATCHER_JUDGEMENT",
  "CAPABILITY_VERIFIED_DIRECTLY",
  "TRANSPORT_CONSTRAINT",
  "NO_VERIFIED_ALTERNATIVE",
] as const;

export const CORRIDOR_POINTS = [
  { name: "Tangi", lat: 20.15, lon: 85.55 },
  { name: "Khordha", lat: 20.183, lon: 85.616 },
  { name: "Bhubaneswar", lat: 20.25, lon: 85.82 },
  { name: "Cuttack", lat: 20.465, lon: 85.883 },
] as const;

export const EVIDENCE_LEDGER = {
  banner: MANDATORY_BANNER,
  parameters: [
    { parameter: "Golden Hour threshold", value: "60 min", status: "ASSUMPTION", note: "Routing flag only; not a clinical promise or destination disqualification." },
    { parameter: "Fallback road factor", value: "1.35 × haversine", status: "ASSUMPTION", note: "Deterministic PoC approximation; not a measured road network." },
    { parameter: "Fallback speed", value: "45 km/h", status: "ASSUMPTION", note: "Used only when OSRM is unavailable." },
    { parameter: "Mismatch penalties", value: "HIGH 18 / critical HIGH 25 / MEDIUM 9 / LOW 4 min", status: "ASSUMPTION", note: "Transparent heuristic weights, not clinically validated weights." },
    { parameter: "Penalty caps", value: "Mismatch 50 / staleness 30 min", status: "ASSUMPTION", note: "Prevents unbounded heuristic scores." },
    { parameter: "Capability TTL", value: "30–1440 min by field", status: "ASSUMPTION", note: "PoC parameters; operational owners must validate every TTL." },
    { parameter: "Simulation", value: "mulberry32 seed 108; 100 cases", status: "SIMULATED", note: SIMULATION_LABEL },
  ],
  morth: [
    { topic: "Odisha road-crash burden", value: null, edition: "", table: "", page: "", url: "", status: MORTH_UNVERIFIED },
    { topic: "NH-16 corridor crash burden", value: null, edition: "", table: "", page: "", url: "", status: MORTH_UNVERIFIED },
    { topic: "National road-crash burden", value: null, edition: "", table: "", page: "", url: "", status: MORTH_UNVERIFIED },
  ],
  dpdp: {
    topic: "DPDP Act 2023 and applicable rules status",
    status: DPDP_UNVERIFIED,
    note: "No compliance conclusion is made. Privacy, retention, consent, security, and breach processes require qualified legal review before operational use.",
  },
  novelty_search: "No structured novelty or comparator review has been completed for this PoC. No first-in-category or uniqueness claim is made. Absence of a reviewed comparator is not evidence that no comparator exists.",
  comparators: [
    { comparator: "108 dispatch operating procedures", status: "UNVERIFIED", source: "", note: "Requires authorised operational documentation." },
    { comparator: "Hospital capability directories", status: "UNVERIFIED", source: "", note: "Requires current authoritative sources and direct verification." },
    { comparator: "Trauma routing decision-support research", status: "UNVERIFIED", source: "", note: "Requires a documented literature review; none is claimed here." },
  ],
};

export const JUDGE_ATTACKS = [
  { attack: "Is this a diagnosis or an automated dispatch decision?", answer: "No. It produces probable capability-need labels and a transparent ranking. A dispatcher must confirm or override the destination, and the ER team assesses the patient on arrival." },
  { attack: "Are the hospital capability values verified?", answer: "No. Every capability field is synthetic PoC seed data and must be verified with the hospital. Public names and approximate coordinates are geographic seeds only." },
  { attack: "Can stale capability data contribute to a poor choice?", answer: "Yes. The PoC makes staleness visible with per-field TTL rings, penalties, expired states, and missing-evidence flags. Those controls do not remove the need for direct verification." },
  { attack: "What happens when every suitable hospital is blocked?", answer: "The system does not auto-dispatch. It exposes the blocked reasons and requires dispatcher review; an override requires a reason code and an audit event." },
  { attack: "What happens if OSRM is unavailable?", answer: "Routing uses the documented haversine fallback at 45 km/h with a 1.35 road factor. Every result labels the travel source as fallback." },
  { attack: "Does the SMS tab integrate with a live 108 gateway?", answer: "No. It demonstrates a synthetic numeric grammar only. No message is sent and no operational SMS protocol approval is claimed." },
  { attack: "Is the Odia interface clinically approved?", answer: "No. Odia labels are machine-drafted interface placeholders and require qualified translation and medical review." },
  { attack: "Does the 100-case run validate clinical performance?", answer: "No. It is a deterministic software benchmark using synthetic cases and capabilities. It is not clinical validation." },
  { attack: "Do the simulation metrics demonstrate patient-outcome improvement?", answer: "No. They are routing surrogates computed from the same heuristic assumptions. They do not measure crashes, mortality, transfer outcomes, or clinical effectiveness." },
  { attack: "Does the hash chain make audit records tamper-proof?", answer: "No. SHA-256 chaining provides tamper evidence for accidental or simple edits. It is not tamper-proof storage and needs access control, replication, retention, and external anchoring in production." },
  { attack: "Is memory fallback persistent?", answer: "No. Memory fallback keeps the demo available but is ephemeral and can differ across serverless instances. Supabase is used only when server environment variables are configured and reachable." },
  { attack: "Is the PoC production security complete?", answer: "No. Authentication, dispatcher authorisation, rate limits, RLS policies, retention, monitoring, and incident response remain production hardening tasks." },
  { attack: "Is DPDP compliance established?", answer: "No. DPDP Act and rules status is marked UNVERIFIED — legal review required." },
  { attack: "Can an override be abused?", answer: "The PoC records a reason code and hash-chained event, but it does not yet authenticate dispatchers or prevent misuse. Production controls are required." },
  { attack: "Does a mass-casualty flag activate an external protocol?", answer: "No. It only highlights the intake count for dispatcher review. No external notification or protocol integration is implemented." },
  { attack: "Do real hospital names imply endorsement?", answer: "No. Names and approximate coordinates are public geographic seeds. Capability values are synthetic and no hospital endorsement is claimed." },
] as const;
