import type {
  Classification,
  CriticalInput,
  IntakeInput,
  Mechanism,
  Need,
  Service,
  Strength,
  TriState,
} from "./types";
import { SERVICE_NAMES } from "./types";

const HIGH_ENERGY: Set<Mechanism> = new Set(["two_wheeler", "car_jeep", "bus_truck", "pedestrian_hit"]);
const STRENGTH_RANK: Record<Strength, number> = { LOW: 1, MEDIUM: 2, HIGH: 3 };

export const CLASSIFIER_RULES = [
  { rule: "R01", when: "Responding is no or trapped is yes; high-energy mechanism", output: "Neurosurgery HIGH; CT HIGH" },
  { rule: "R02", when: "Heavy bleeding is yes", output: "BloodBank HIGH; TraumaBay HIGH" },
  { rule: "R03", when: "Fire is yes", output: "Burns HIGH; ICU HIGH; BloodBank HIGH" },
  { rule: "R04", when: "Two-wheeler mechanism", output: "Orthopaedics HIGH; TraumaBay HIGH; responding no adds Neurosurgery/CT HIGH" },
  { rule: "R05", when: "Car/jeep or bus/truck high-energy mechanism", output: "CT/Orthopaedics/TraumaBay HIGH; trapped or responding no adds Neurosurgery/ICU HIGH" },
  { rule: "R06", when: "Pedestrian hit", output: "CT/Orthopaedics/BloodBank/TraumaBay HIGH; responding no adds Neurosurgery/ICU HIGH" },
  { rule: "R07", when: "Age band", output: "Child adds Paediatric HIGH; older adds ICU/Orthopaedics MEDIUM" },
  { rule: "R08", when: "Injured count is 3+", output: "BloodBank/TraumaBay/ICU HIGH; mass_casualty true" },
  { rule: "R09", when: "Critical evidence is unknown", output: "Explicit missing_evidence; uncertain-only needs are MEDIUM; known HIGH rules are not silently lowered" },
] as const;

function isUnknown(value: TriState): value is "unknown" {
  return value === "unknown";
}

export function missingCriticalEvidence(critical: CriticalInput, mechanism: Mechanism, helmet: IntakeInput["helmet_status"]): string[] {
  const missing: string[] = [];
  if (isUnknown(critical.responding)) missing.push("responding status unknown");
  if (isUnknown(critical.heavy_bleeding)) missing.push("bleeding status unknown");
  if (isUnknown(critical.trapped)) missing.push("trapped status unknown");
  if (isUnknown(critical.fire)) missing.push("fire status unknown");
  if (mechanism === "two_wheeler" && helmet === "unknown") missing.push("helmet status unknown");
  return missing;
}

export function classifyIncident(input: IntakeInput): Classification {
  const { mechanism, critical, injured_count, age_band, helmet_status } = input;
  const needs = new Map<Service, Need>();
  const globalMissing = missingCriticalEvidence(critical, mechanism, helmet_status);
  if (age_band === "unknown") globalMissing.push("age band unknown");
  const highEnergy = HIGH_ENERGY.has(mechanism);
  const respondingNo = critical.responding === false;
  const trappedYes = critical.trapped === true;

  const add = (service: Service, strength: Strength, reason: string, missing: string[] = []) => {
    const existing = needs.get(service);
    if (existing) {
      if (STRENGTH_RANK[strength] > STRENGTH_RANK[existing.strength]) existing.strength = strength;
      if (!existing.reason.includes(reason)) existing.reason = `${existing.reason}; ${reason}`;
      existing.missing_evidence = [...new Set([...existing.missing_evidence, ...missing])];
      return;
    }
    needs.set(service, { service, strength, reason, missing_evidence: [...new Set(missing)] });
  };

  // Uncertainty creates only explicitly labelled MEDIUM probable needs. It never
  // silently lowers a need supported by an independent, known HIGH rule.
  const addUncertain = (service: Service, reason: string, evidence: string) => {
    if (needs.has(service)) return;
    add(service, "MEDIUM", reason, [evidence]);
  };

  if ((respondingNo || trappedYes) && highEnergy) {
    const reason = respondingNo ? "Responding status is no after a high-energy mechanism" : "Trapped status is yes after a high-energy mechanism";
    add("Neurosurgery", "HIGH", reason);
    add("CT", "HIGH", reason);
  }

  if (critical.heavy_bleeding === true) {
    add("BloodBank", "HIGH", "Heavy bleeding reported");
    add("TraumaBay", "HIGH", "Heavy bleeding reported");
  }

  if (critical.fire === true) {
    add("Burns", "HIGH", "Fire involvement reported");
    add("ICU", "HIGH", "Fire involvement reported");
    add("BloodBank", "HIGH", "Fire involvement reported");
  }

  if (mechanism === "two_wheeler") {
    add("Orthopaedics", "HIGH", "Two-wheeler mechanism");
    add("TraumaBay", "HIGH", "Two-wheeler mechanism");
    if (respondingNo) {
      add("Neurosurgery", "HIGH", "Two-wheeler mechanism with responding status no");
      add("CT", "HIGH", "Two-wheeler mechanism with responding status no");
    }
    if (helmet_status === "unknown") {
      for (const service of ["Neurosurgery", "CT"] as Service[]) {
        const need = needs.get(service);
        if (need && !need.missing_evidence.includes("helmet status unknown")) need.missing_evidence.push("helmet status unknown");
      }
    }
  }

  if (mechanism === "car_jeep" || mechanism === "bus_truck") {
    add("CT", "HIGH", `${mechanism === "car_jeep" ? "Car/jeep" : "Bus/truck"} high-energy mechanism`);
    add("Orthopaedics", "HIGH", "High-energy vehicle mechanism");
    add("TraumaBay", "HIGH", "High-energy vehicle mechanism");
    if (trappedYes || respondingNo) {
      add("Neurosurgery", "HIGH", "High-energy vehicle mechanism with trapped or responding status no");
      add("ICU", "HIGH", "High-energy vehicle mechanism with trapped or responding status no");
    }
  }

  if (mechanism === "pedestrian_hit") {
    add("CT", "HIGH", "Pedestrian-hit mechanism");
    add("Orthopaedics", "HIGH", "Pedestrian-hit mechanism");
    add("BloodBank", "HIGH", "Pedestrian-hit mechanism");
    add("TraumaBay", "HIGH", "Pedestrian-hit mechanism");
    if (respondingNo) {
      add("Neurosurgery", "HIGH", "Pedestrian hit with responding status no");
      add("ICU", "HIGH", "Pedestrian hit with responding status no");
    }
  }

  if (age_band === "child") add("Paediatric", "HIGH", "Child age band reported");
  if (age_band === "older") {
    add("ICU", "MEDIUM", "Older age band reported");
    add("Orthopaedics", "MEDIUM", "Older age band reported");
  }

  const massCasualty = injured_count >= 3;
  if (massCasualty) {
    add("BloodBank", "HIGH", "Injured count is 3 or more");
    add("TraumaBay", "HIGH", "Injured count is 3 or more");
    add("ICU", "HIGH", "Injured count is 3 or more");
  }

  if (highEnergy && isUnknown(critical.responding)) {
    addUncertain("Neurosurgery", "Responding status unknown after a high-energy mechanism", "responding status unknown");
    addUncertain("CT", "Responding status unknown after a high-energy mechanism", "responding status unknown");
  }
  if (highEnergy && isUnknown(critical.trapped)) {
    addUncertain("Neurosurgery", "Trapped status unknown after a high-energy mechanism", "trapped status unknown");
    addUncertain("CT", "Trapped status unknown after a high-energy mechanism", "trapped status unknown");
    if (mechanism !== "two_wheeler") addUncertain("ICU", "Trapped status unknown after a high-energy vehicle mechanism", "trapped status unknown");
  }
  if (isUnknown(critical.heavy_bleeding)) {
    addUncertain("BloodBank", "Bleeding status unknown", "bleeding status unknown");
    addUncertain("TraumaBay", "Bleeding status unknown", "bleeding status unknown");
  }
  if (isUnknown(critical.fire)) {
    addUncertain("Burns", "Fire status unknown", "fire status unknown");
    addUncertain("ICU", "Fire status unknown", "fire status unknown");
    addUncertain("BloodBank", "Fire status unknown", "fire status unknown");
  }

  if (critical.none && [critical.responding, critical.heavy_bleeding, critical.trapped, critical.fire].some((value) => value === true)) {
    globalMissing.push("conflicting critical selections: none is selected with a positive critical flag");
  }

  const orderedNeeds = SERVICE_NAMES.map((service) => needs.get(service)).filter((need): need is Need => Boolean(need));
  return {
    needs: orderedNeeds,
    missing_evidence: [...new Set(globalMissing)],
    mass_casualty: massCasualty,
  };
}

const MECHANISMS: Mechanism[] = ["two_wheeler", "car_jeep", "bus_truck", "pedestrian_hit", "other"];
const AGE_BANDS: IntakeInput["age_band"][] = ["adult", "child", "older", "unknown"];
const HELMET_STATUSES: IntakeInput["helmet_status"][] = ["yes", "no", "unknown"];

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function parseTriState(value: unknown): TriState {
  if (value === true || value === "yes" || value === "true" || value === 1) return true;
  if (value === false || value === "no" || value === "false" || value === 0) return false;
  return "unknown";
}

function cleanLandmark(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") throw new Error("landmark must be text");
  const landmark = value.trim();
  if (landmark.length < 2 || landmark.length > 120) throw new Error("landmark must contain 2 to 120 characters");
  if (!/^[\p{L}\p{N} ,\-/&()–—]+$/u.test(landmark)) throw new Error("landmark contains unsupported characters");
  if ((landmark.match(/\d/g) ?? []).length >= 6) throw new Error("landmark must not contain phone, plate, or identity numbers");
  if (/@/.test(landmark) || /^[A-Z]{2}[ -]?\d{1,2}[ -]?[A-Z]{1,3}[ -]?\d{4}$/i.test(landmark)) {
    throw new Error("landmark must not contain contact or plate details");
  }
  return landmark;
}

export function parseIntakeInput(body: unknown): IntakeInput {
  const root = record(body);
  const mechanism = root.mechanism as Mechanism;
  if (!MECHANISMS.includes(mechanism)) throw new Error("mechanism is invalid");
  const criticalRoot = record(root.critical);
  const countValue = root.injured_count === "3+" ? 3 : Number(root.injured_count);
  if (![1, 2, 3].includes(countValue)) throw new Error("injured_count must be 1, 2, or 3");
  const ageBand = (root.age_band ?? "unknown") as IntakeInput["age_band"];
  if (!AGE_BANDS.includes(ageBand)) throw new Error("age_band is invalid");
  const helmetStatus = (root.helmet_status ?? "unknown") as IntakeInput["helmet_status"];
  if (!HELMET_STATUSES.includes(helmetStatus)) throw new Error("helmet_status is invalid");
  const locationRoot = record(root.location);
  const hasLat = locationRoot.lat !== undefined && locationRoot.lat !== null && locationRoot.lat !== "";
  const hasLon = locationRoot.lon !== undefined && locationRoot.lon !== null && locationRoot.lon !== "";
  if (hasLat !== hasLon) throw new Error("lat and lon must be supplied together");
  let location: IntakeInput["location"] = { landmark: cleanLandmark(locationRoot.landmark) };
  if (hasLat && hasLon) {
    const lat = Number(locationRoot.lat);
    const lon = Number(locationRoot.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      throw new Error("location coordinates are invalid");
    }
    location = { ...location, lat, lon };
  }
  return {
    mechanism,
    critical: {
      responding: parseTriState(criticalRoot.responding),
      heavy_bleeding: parseTriState(criticalRoot.heavy_bleeding),
      trapped: parseTriState(criticalRoot.trapped),
      fire: parseTriState(criticalRoot.fire),
      none: criticalRoot.none === true,
    },
    injured_count: countValue as 1 | 2 | 3,
    age_band: ageBand,
    helmet_status: helmetStatus,
    location,
  };
}
