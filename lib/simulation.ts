import { classifyIncident } from "./classifier";
import { GOLDEN_HOUR_MIN, MANDATORY_BANNER, SIMULATION_LABEL } from "./constants";
import { round } from "./format";
import { deterministicTravelMatrix } from "./osrm";
import { highCriticalMissing, isUnstableInput, rankHospitals } from "./routing";
import { createSeedHospitals } from "./seed";
import { CORRIDOR_POINTS } from "./constants";
import type { AgeBand, Hospital, Mechanism, SimulationCase, SimulationResult, TriState } from "./types";

export const SIMULATION_TIME = Date.UTC(2026, 0, 1, 0, 0, 0);

export function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedMechanism(random: number): Mechanism {
  if (random < 0.45) return "two_wheeler";
  if (random < 0.70) return "car_jeep";
  if (random < 0.80) return "bus_truck";
  if (random < 0.95) return "pedestrian_hit";
  return "other";
}

function triState(random: number, yesProbability: number, unknownProbability = 0.1): TriState {
  if (random < yesProbability) return true;
  if (random < yesProbability + (1 - yesProbability - unknownProbability)) return false;
  return "unknown";
}

function cloneWithSeededExpiry(base: Hospital[], seed: number, caseIndex: number): Hospital[] {
  const random = mulberry32((seed ^ 0xc0ffee ^ Math.imul(caseIndex + 1, 7919)) >>> 0);
  return base.map((hospital) => {
    const capabilities = Object.fromEntries(Object.entries(hospital.capabilities).map(([service, capability]) => {
      const draw = random();
      let verified_at = capability.verified_at;
      // Every synthetic hospital receives the same repeatable expiry process;
      // no destination is protected to force a favourable benchmark result.
      if (capability.verified_at) {
        if (draw < 0.08) verified_at = new Date(SIMULATION_TIME - capability.ttl_minutes * (1.05 + random() * 0.45) * 60000).toISOString();
        else if (draw < 0.22) verified_at = new Date(SIMULATION_TIME - capability.ttl_minutes * (0.5 + random() * 0.45) * 60000).toISOString();
      }
      return [service, { ...capability, verified_at }];
    })) as Hospital["capabilities"];
    return { ...hospital, capabilities };
  });
}

const percentage = (numerator: number, denominator: number) => denominator === 0 ? 0 : round((numerator / denominator) * 100);

export function runSimulation(seed = 108, cases = 100): SimulationResult {
  if (!Number.isInteger(seed) || !Number.isInteger(cases) || cases < 1 || cases > 500) {
    throw new Error("seed must be an integer and cases must be an integer from 1 to 500");
  }
  const random = mulberry32(seed);
  const baseHospitals = createSeedHospitals(SIMULATION_TIME);
  const caseTable: SimulationCase[] = [];
  let nearestGapCases = 0;
  let mismatchAvoidedCases = 0;
  let goldenHourViolations = 0;
  let transferRiskAvoidedCases = 0;
  let noRecommendationCases = 0;
  let travelDeltaTotal = 0;
  let recommendationCases = 0;

  for (let index = 0; index < cases; index += 1) {
    const mechanism = weightedMechanism(random());
    const trappedProbability = mechanism === "bus_truck" ? 0.28 : mechanism === "car_jeep" ? 0.18 : mechanism === "two_wheeler" ? 0.12 : 0.07;
    const critical = {
      responding: triState(random(), 0.68, 0.1),
      heavy_bleeding: triState(random(), mechanism === "pedestrian_hit" ? 0.38 : 0.24, 0.12),
      trapped: triState(random(), trappedProbability, 0.08),
      fire: triState(random(), 0.045, 0.055),
      none: false,
    };
    const countRandom = random();
    const injured_count = countRandom < 0.62 ? 1 : countRandom < 0.87 ? 2 : 3;
    const ageRandom = random();
    const age_band: AgeBand = ageRandom < 0.68 ? "adult" : ageRandom < 0.78 ? "child" : ageRandom < 0.93 ? "older" : "unknown";
    const helmetRandom = random();
    const helmet_status = mechanism === "two_wheeler" ? (helmetRandom < 0.55 ? "yes" : helmetRandom < 0.85 ? "no" : "unknown") : "unknown";
    const corridor = CORRIDOR_POINTS[Math.floor(random() * CORRIDOR_POINTS.length)];
    const originLat = corridor.lat + (random() - 0.5) * 0.12;
    const originLon = corridor.lon + (random() - 0.5) * 0.12;
    const timeOfDay = Math.floor(random() * 1440);
    const classification = classifyIncident({
      mechanism,
      critical,
      injured_count: injured_count as 1 | 2 | 3,
      age_band,
      helmet_status,
      location: { lat: originLat, lon: originLon, landmark: `${corridor.name} synthetic origin` },
    });
    const hospitals = cloneWithSeededExpiry(baseHospitals, seed, index);
    const matrix = deterministicTravelMatrix(originLat, originLon, hospitals);
    const nearest = [...hospitals].sort((a, b) => matrix.travel_min[a.id] - matrix.travel_min[b.id] || a.id.localeCompare(b.id))[0];
    const ranking = rankHospitals({
      incident_id: `SIM-${String(index + 1).padStart(3, "0")}`,
      needs: classification.needs,
      hospitals,
      travel_min: matrix.travel_min,
      distance_km: matrix.distance_km,
      now: SIMULATION_TIME,
      golden_hour_min: GOLDEN_HOUR_MIN,
      unstable: isUnstableInput(critical),
      travel_source: "fallback",
    });
    const allRanks = [...ranking.ranked, ...ranking.blocked];
    const nearestRank = allRanks.find((rank) => rank.hospital_id === nearest.id);
    const rankedRank = ranking.recommended_hospital_id ? allRanks.find((rank) => rank.hospital_id === ranking.recommended_hospital_id) : undefined;
    if (!nearestRank) throw new Error("Simulation failed to score the nearest hospital");
    const nearestMissing = highCriticalMissing(nearestRank);
    const nearestHasGap = nearestMissing.length > 0;
    const rankedAvoidsBlock = Boolean(rankedRank && !rankedRank.capability_block);
    const mismatchAvoided = nearestHasGap && Boolean(rankedRank && highCriticalMissing(rankedRank).length === 0 && !rankedRank.golden_hour_exceeded);
    const transferAvoided = nearestHasGap && rankedAvoidsBlock;
    const delta = rankedRank ? round(rankedRank.travel_min - nearestRank.travel_min) : null;

    if (nearestHasGap) nearestGapCases += 1;
    if (mismatchAvoided) mismatchAvoidedCases += 1;
    if (transferAvoided) transferRiskAvoidedCases += 1;
    if (rankedRank) {
      recommendationCases += 1;
      travelDeltaTotal += rankedRank.travel_min - nearestRank.travel_min;
      if (rankedRank.golden_hour_exceeded) goldenHourViolations += 1;
    } else {
      noRecommendationCases += 1;
    }

    caseTable.push({
      case_id: `SIM-${String(index + 1).padStart(3, "0")}`,
      mechanism,
      origin_segment: corridor.name,
      time_of_day_min: timeOfDay,
      nearest_hospital_id: nearest.id,
      nearest_travel_min: nearestRank.travel_min,
      ranked_hospital_id: rankedRank?.hospital_id ?? null,
      ranked_travel_min: rankedRank?.travel_min ?? null,
      travel_delta_min: delta,
      nearest_high_critical_missing: nearestMissing,
      ranked_capability_block: rankedRank?.capability_block ?? null,
      golden_hour_violation: rankedRank?.golden_hour_exceeded ?? null,
      mismatch_avoided: mismatchAvoided,
      transfer_risk_exposure_avoided: transferAvoided,
      mass_casualty: classification.mass_casualty,
    });
  }

  return {
    label: SIMULATION_LABEL,
    banner: MANDATORY_BANNER,
    seed,
    cases,
    fixed_capability_time: new Date(SIMULATION_TIME).toISOString(),
    metrics: {
      mismatch_avoided_pct: percentage(mismatchAvoidedCases, nearestGapCases),
      avg_travel_delta_min: recommendationCases ? round(travelDeltaTotal / recommendationCases) : 0,
      golden_hour_violation_pct: percentage(goldenHourViolations, recommendationCases),
      simulated_transfer_risk_exposure_reduction_pct: percentage(transferRiskAvoidedCases, nearestGapCases),
    },
    counts: {
      cases,
      nearest_high_critical_gap_cases: nearestGapCases,
      mismatch_avoided_cases: mismatchAvoidedCases,
      ranked_golden_hour_violations: goldenHourViolations,
      transfer_risk_exposure_avoided_cases: transferRiskAvoidedCases,
      no_recommendation_cases: noRecommendationCases,
    },
    metric_definitions: {
      mismatch_avoided_pct: "Among cases where NEAREST lacks a HIGH critical need: percentage where CRASHRIGHT has every HIGH critical need available and ranked travel is within the 60-minute ASSUMPTION.",
      avg_travel_delta_min: "Mean CRASHRIGHT travel minus NEAREST travel across cases with a recommendation; positive values indicate additional estimated travel.",
      golden_hour_violation_pct: "Percentage of cases with a recommendation where ranked travel exceeds the 60-minute ASSUMPTION.",
      simulated_transfer_risk_exposure_reduction_pct: "SIMULATED SURROGATE: among cases where NEAREST lacks a HIGH critical need, percentage where CRASHRIGHT avoids capability_block. This is not a measured clinical outcome.",
    },
    case_table: caseTable,
  };
}
