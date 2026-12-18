import {
  CRITICAL_HIGH_PENALTY,
  CRITICAL_SERVICES,
  GOLDEN_HOUR_MIN,
  MANDATORY_BANNER,
  MISMATCH_CAP_MIN,
  PENALTIES,
  STALENESS_CAP_MIN,
  UNKNOWN_HIGH_PENALTY,
} from "./constants";
import { TRAVEL_LABELS } from "./osrm";
import { blankCapability } from "./seed";
import { getTtlSnapshot, isEffectivelyAvailable } from "./ttl";
import type {
  Hospital,
  HospitalRank,
  Need,
  NeedScoreRow,
  RankingResult,
  Service,
  TravelSource,
} from "./types";
import { round } from "./format";

export interface RankOptions {
  incident_id?: string;
  needs: Need[];
  hospitals: Hospital[];
  travel_min: Record<string, number>;
  distance_km?: Record<string, number>;
  now?: number | string | Date;
  golden_hour_min?: number;
  unstable?: boolean;
  travel_source?: TravelSource;
}

const unique = (values: string[]) => [...new Set(values)];
const timeValue = (now: number | string | Date | undefined) => now instanceof Date ? now.getTime() : typeof now === "number" ? now : now ? Date.parse(now) : Date.now();

function compareRanks(a: HospitalRank, b: HospitalRank): number {
  return a.total_cost - b.total_cost
    || a.travel_min - b.travel_min
    || a.missing_high_count - b.missing_high_count
    || (b.last_relevant_verified_at ? Date.parse(b.last_relevant_verified_at) : 0) - (a.last_relevant_verified_at ? Date.parse(a.last_relevant_verified_at) : 0)
    || a.hospital_id.localeCompare(b.hospital_id);
}

function nearestByTravel(ranks: HospitalRank[]): HospitalRank | undefined {
  return [...ranks].sort((a, b) => a.travel_min - b.travel_min || a.hospital_id.localeCompare(b.hospital_id))[0];
}

export function rankHospitals(options: RankOptions): RankingResult {
  const nowMs = timeValue(options.now);
  const goldenHour = options.golden_hour_min ?? GOLDEN_HOUR_MIN;
  const source = options.travel_source ?? "fallback";
  const label = TRAVEL_LABELS[source];
  const unstable = options.unstable ?? false;

  const evaluated: HospitalRank[] = options.hospitals.map((hospital) => {
    const travel = options.travel_min[hospital.id];
    if (!Number.isFinite(travel) || travel < 0) throw new Error(`Missing travel time for ${hospital.id}`);
    const rows: NeedScoreRow[] = [];
    const hospitalFlags: string[] = [];
    let mismatchRaw = 0;
    let stalenessRaw = 0;
    let capabilityBlock = false;
    let missingHigh = 0;
    const relevantVerifiedTimes: number[] = [];

    for (const need of options.needs) {
      const capability = hospital.capabilities[need.service] ?? blankCapability(need.service);
      const ttl = getTtlSnapshot(capability, nowMs);
      const effective = ttl.effective_status;
      const available = effective === "available";
      const flags: string[] = [];
      let mismatch = 0;

      if (ttl.age_min !== null && capability.verified_at) relevantVerifiedTimes.push(Date.parse(capability.verified_at));
      if (effective === "unknown") flags.push("capability unknown (must verify)");
      if (effective === "expired") flags.push("capability record expired");

      if (!available) {
        if (need.strength === "HIGH") {
          if (effective === "unknown") mismatch = UNKNOWN_HIGH_PENALTY;
          else if (CRITICAL_SERVICES.has(need.service)) mismatch = CRITICAL_HIGH_PENALTY;
          else mismatch = PENALTIES.HIGH;
          missingHigh += 1;
          if (CRITICAL_SERVICES.has(need.service)) {
            capabilityBlock = true;
            if (effective !== "unknown") flags.push("critical capability missing");
          }
        } else {
          mismatch = PENALTIES[need.strength];
        }
      }

      mismatchRaw += mismatch;
      stalenessRaw += ttl.staleness_penalty;
      rows.push({
        service: need.service,
        strength: need.strength,
        field_status: capability.status,
        effective_status: effective,
        verified_at: capability.verified_at,
        verifier: capability.verifier,
        age_min: ttl.age_min === null ? null : round(ttl.age_min),
        ttl_minutes: capability.ttl_minutes,
        age_ratio: ttl.age_ratio === null ? null : round(ttl.age_ratio, 4),
        mismatch_penalty: round(mismatch),
        staleness_penalty: round(ttl.staleness_penalty),
        flags: unique(flags),
      });
      hospitalFlags.push(...flags);
    }

    const mismatchPenalty = Math.min(MISMATCH_CAP_MIN, mismatchRaw);
    const stalenessPenalty = Math.min(STALENESS_CAP_MIN, stalenessRaw);
    if (travel > goldenHour) hospitalFlags.push("Golden Hour exceeded");
    const lastVerified = relevantVerifiedTimes.length ? new Date(Math.max(...relevantVerifiedTimes)).toISOString() : null;
    const stabilisationCapable = isEffectivelyAvailable(hospital.capabilities.TraumaBay, nowMs)
      && isEffectivelyAvailable(hospital.capabilities.BloodBank, nowMs);

    return {
      hospital_id: hospital.id,
      hospital_name: hospital.name,
      segment: hospital.segment,
      lat: hospital.lat,
      lon: hospital.lon,
      distance_km: options.distance_km?.[hospital.id] ?? 0,
      travel_min: round(travel),
      travel_source: source,
      travel_label: label,
      mismatch_penalty: round(mismatchPenalty),
      staleness_penalty: round(stalenessPenalty),
      total_cost: round(travel + mismatchPenalty + stalenessPenalty),
      golden_hour_exceeded: travel > goldenHour,
      capability_block: capabilityBlock,
      blocked: false,
      block_reason: null,
      stabilisation_capable: stabilisationCapable,
      missing_high_count: missingHigh,
      last_relevant_verified_at: lastVerified,
      flags: unique(hospitalFlags),
      needs: rows,
    };
  });

  const hasNonBlockedAlternativeWithinGoldenHour = evaluated.some((rank) => !rank.capability_block && rank.travel_min <= goldenHour);
  for (const rank of evaluated) {
    if (rank.capability_block && hasNonBlockedAlternativeWithinGoldenHour) {
      rank.blocked = true;
      rank.block_reason = "blocked — only allowed if no alternative";
      rank.flags = unique([...rank.flags, rank.block_reason]);
    } else if (rank.capability_block) {
      rank.flags = unique([...rank.flags, "no non-blocked alternative within Golden Hour — dispatcher review required"]);
    }
  }

  const ranked = evaluated.filter((rank) => !rank.blocked).sort(compareRanks);
  const blocked = evaluated.filter((rank) => rank.blocked).sort(compareRanks);

  if (unstable && ranked.length) {
    const stabilisation = ranked.filter((rank) => rank.stabilisation_capable);
    const withinGoldenHour = stabilisation.filter((rank) => !rank.golden_hour_exceeded);
    const preferred = nearestByTravel(withinGoldenHour) ?? nearestByTravel(stabilisation);
    if (preferred) {
      const index = ranked.findIndex((rank) => rank.hospital_id === preferred.hospital_id);
      ranked.splice(index, 1);
      if (withinGoldenHour.length) preferred.flags = unique([...preferred.flags, "unstable preference — nearest stabilisation-capable within Golden Hour"]);
      else if (preferred.golden_hour_exceeded) preferred.flags = unique([...preferred.flags, "Golden Hour exceeded — stabilisation destination; prepare transfer"]);
      ranked.unshift(preferred);
    } else {
      ranked[0].flags = unique([...ranked[0].flags, "No non-blocked stabilisation-capable destination — dispatcher escalation required"]);
    }
  }

  return {
    incident_id: options.incident_id ?? "SIMULATION",
    generated_at: new Date(nowMs).toISOString(),
    golden_hour_min: goldenHour,
    golden_hour_assumption: "60 minutes is an ASSUMPTION for flagging only; it is not a clinical guarantee or automatic disqualification.",
    unstable,
    travel_source: source,
    travel_label: label,
    recommended_hospital_id: ranked[0]?.hospital_id ?? null,
    ranked,
    blocked,
    needs_snapshot: options.needs.map((need) => ({ ...need, missing_evidence: [...need.missing_evidence] })),
    banner: MANDATORY_BANNER,
  };
}

export function isUnstableInput(critical: { responding: boolean | "unknown"; heavy_bleeding: boolean | "unknown"; trapped: boolean | "unknown" }): boolean {
  return critical.responding === false || critical.heavy_bleeding === true || critical.trapped === true;
}

export function highCriticalMissing(rank: HospitalRank): Service[] {
  return rank.needs.filter((row) => row.strength === "HIGH" && CRITICAL_SERVICES.has(row.service) && row.effective_status !== "available").map((row) => row.service);
}
