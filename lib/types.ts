export const SERVICE_NAMES = [
  "CT",
  "Neurosurgery",
  "Orthopaedics",
  "BloodBank",
  "ICU",
  "Burns",
  "Paediatric",
  "TraumaBay",
] as const;

export type Service = (typeof SERVICE_NAMES)[number];
export type Strength = "HIGH" | "MEDIUM" | "LOW";
export type CapabilityStatus = "available" | "unavailable" | "unknown";
export type EffectiveStatus = CapabilityStatus | "expired";
export type Mechanism = "two_wheeler" | "car_jeep" | "bus_truck" | "pedestrian_hit" | "other";
export type AgeBand = "adult" | "child" | "older" | "unknown";
export type TriState = boolean | "unknown";
export type HelmetStatus = "yes" | "no" | "unknown";
export type IntakeSource = "web" | "sms" | "operator";
export type TravelSource = "osrm" | "fallback";

export interface CriticalInput {
  responding: TriState;
  heavy_bleeding: TriState;
  trapped: TriState;
  fire: TriState;
  none: boolean;
}

export interface IncidentLocation {
  lat?: number;
  lon?: number;
  landmark?: string;
}

export interface IntakeInput {
  mechanism: Mechanism;
  critical: CriticalInput;
  injured_count: 1 | 2 | 3;
  age_band: AgeBand;
  helmet_status: HelmetStatus;
  location: IncidentLocation;
}

export interface Need {
  service: Service;
  strength: Strength;
  reason: string;
  missing_evidence: string[];
}

export interface Classification {
  needs: Need[];
  missing_evidence: string[];
  mass_casualty: boolean;
}

export interface HospitalCapability {
  service: Service;
  status: CapabilityStatus;
  verifier: string;
  verified_at: string | null;
  ttl_minutes: number;
}

export interface Hospital {
  id: string;
  name: string;
  lat: number;
  lon: number;
  segment: "Bhubaneswar" | "Cuttack" | "Khordha" | "Tangi";
  capabilities: Record<Service, HospitalCapability>;
  seed_notice: string;
}

export interface Incident {
  incident_id: string;
  created_at: string;
  input: IntakeInput;
  source: IntakeSource;
  needs: Need[];
  missing_evidence: string[];
  mass_casualty: boolean;
  status: "intake" | "ranked" | "confirmed";
  latest_ranking?: RankingResult;
  confirmed_hospital_id?: string;
  override_reason?: string;
  handoff?: HandoffPayload;
}

export interface AuditEvent {
  seq: number;
  ts_iso: string;
  incident_id: string;
  type: string;
  payload: Record<string, unknown>;
  prev_hash: string;
  hash: string;
}

export interface ChainVerification {
  chain_valid: boolean;
  first_bad_seq: number | null;
  verified_events: number;
}

export interface NeedScoreRow {
  service: Service;
  strength: Strength;
  field_status: CapabilityStatus;
  effective_status: EffectiveStatus;
  verified_at: string | null;
  verifier: string;
  age_min: number | null;
  ttl_minutes: number;
  age_ratio: number | null;
  mismatch_penalty: number;
  staleness_penalty: number;
  flags: string[];
}

export interface HospitalRank {
  hospital_id: string;
  hospital_name: string;
  segment: Hospital["segment"];
  lat: number;
  lon: number;
  distance_km: number;
  travel_min: number;
  travel_source: TravelSource;
  travel_label: string;
  mismatch_penalty: number;
  staleness_penalty: number;
  total_cost: number;
  golden_hour_exceeded: boolean;
  capability_block: boolean;
  blocked: boolean;
  block_reason: string | null;
  stabilisation_capable: boolean;
  missing_high_count: number;
  last_relevant_verified_at: string | null;
  flags: string[];
  needs: NeedScoreRow[];
}

export interface RankingResult {
  incident_id: string;
  generated_at: string;
  golden_hour_min: number;
  golden_hour_assumption: string;
  unstable: boolean;
  travel_source: TravelSource;
  travel_label: string;
  recommended_hospital_id: string | null;
  ranked: HospitalRank[];
  blocked: HospitalRank[];
  needs_snapshot: Need[];
  banner: string;
}

export interface HandoffPayload {
  incident_id: string;
  generated_at: string;
  banner: string;
  source: IntakeSource;
  incident: {
    created_at: string;
    mechanism: Mechanism;
    critical: CriticalInput;
    injured_count: number;
    age_band: AgeBand;
    helmet_status: HelmetStatus;
    location: IncidentLocation;
    mass_casualty: boolean;
  };
  needs: Need[];
  missing_evidence: string[];
  destination: {
    hospital_id: string;
    hospital_name: string;
    segment: string;
    travel_min: number;
    travel_source: TravelSource;
    travel_label: string;
    total_cost: number;
    flags: string[];
  };
  confirmation: {
    status: "confirmed" | "override";
    override_reason: string | null;
    confirmed_at: string;
    dispatcher_attestation: string;
  };
  pre_arrival_actions: string[];
  privacy_notice: string;
  audit_seq: number;
}

export interface SimulationCase {
  case_id: string;
  mechanism: Mechanism;
  origin_segment: string;
  time_of_day_min: number;
  nearest_hospital_id: string;
  nearest_travel_min: number;
  ranked_hospital_id: string | null;
  ranked_travel_min: number | null;
  travel_delta_min: number | null;
  nearest_high_critical_missing: Service[];
  ranked_capability_block: boolean | null;
  golden_hour_violation: boolean | null;
  mismatch_avoided: boolean;
  transfer_risk_exposure_avoided: boolean;
  mass_casualty: boolean;
}

export interface SimulationResult {
  label: "SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION";
  banner: string;
  seed: number;
  cases: number;
  fixed_capability_time: string;
  metrics: {
    mismatch_avoided_pct: number;
    avg_travel_delta_min: number;
    golden_hour_violation_pct: number;
    simulated_transfer_risk_exposure_reduction_pct: number;
  };
  counts: {
    cases: number;
    nearest_high_critical_gap_cases: number;
    mismatch_avoided_cases: number;
    ranked_golden_hour_violations: number;
    transfer_risk_exposure_avoided_cases: number;
    no_recommendation_cases: number;
  };
  metric_definitions: Record<string, string>;
  case_table: SimulationCase[];
}
