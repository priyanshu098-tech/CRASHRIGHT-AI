import { MANDATORY_BANNER } from "./constants";
import type { HandoffPayload, Hospital, HospitalRank, Incident } from "./types";

export const round = (value: number, digits = 2): number => {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

export const formatMinutes = (value: number | null | undefined): string => value === null || value === undefined ? "Unknown" : `${round(value, 1)} min`;
export const shortHash = (hash: string): string => `${hash.slice(0, 10)}…${hash.slice(-8)}`;
export const formatUtc = (iso: string): string => new Date(iso).toISOString().replace("T", " ").replace(".000Z", " UTC");

export function buildHandoff(options: {
  incident: Incident;
  hospital: Hospital;
  rank: HospitalRank;
  confirmedAt: string;
  override: boolean;
  overrideReason: string | null;
  auditSeq: number;
}): HandoffPayload {
  const { incident, hospital, rank, confirmedAt, override, overrideReason, auditSeq } = options;
  return {
    incident_id: incident.incident_id,
    generated_at: confirmedAt,
    banner: MANDATORY_BANNER,
    source: incident.source,
    incident: {
      created_at: incident.created_at,
      mechanism: incident.input.mechanism,
      critical: incident.input.critical,
      injured_count: incident.input.injured_count,
      age_band: incident.input.age_band,
      helmet_status: incident.input.helmet_status,
      location: incident.input.location,
      mass_casualty: incident.mass_casualty,
    },
    needs: incident.needs,
    missing_evidence: incident.missing_evidence,
    destination: {
      hospital_id: hospital.id,
      hospital_name: hospital.name,
      segment: hospital.segment,
      travel_min: rank.travel_min,
      travel_source: rank.travel_source,
      travel_label: rank.travel_label,
      total_cost: rank.total_cost,
      flags: rank.flags,
    },
    confirmation: {
      status: override ? "override" : "confirmed",
      override_reason: override ? overrideReason : null,
      confirmed_at: confirmedAt,
      dispatcher_attestation: "Responsible dispatcher confirmed this destination in the PoC interface; operational identity and authorisation are not implemented.",
    },
    pre_arrival_actions: [
      "ER team to assess on arrival.",
      "Verify probable capability needs and current capability directly with the receiving team.",
      "Communicate every missing-evidence flag and the mass-casualty flag when present.",
      "If a Golden Hour exceeded flag is present, prepare transfer coordination under local protocol.",
    ],
    privacy_notice: "Random incident ID only. No patient names, phone numbers, photos, or plate numbers are intended or required.",
    audit_seq: auditSeq,
  };
}
