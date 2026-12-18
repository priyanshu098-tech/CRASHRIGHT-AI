import { CAPABILITY_SEED_NOTICE, SERVICE_TTL } from "./constants";
import { SERVICE_NAMES } from "./types";
import type { CapabilityStatus, Hospital, HospitalCapability, Service } from "./types";

interface SeedOverride {
  status?: CapabilityStatus;
  ageRatio?: number;
  verified?: boolean;
}

type CapabilitySeed = Record<Service, SeedOverride>;

const fresh: SeedOverride = { status: "available", ageRatio: 0.2 };
const unavailable: SeedOverride = { status: "unavailable", ageRatio: 0.2 };
const unknown: SeedOverride = { status: "unknown", verified: false };

function capabilities(now: number, overrides: Partial<CapabilitySeed>): Record<Service, HospitalCapability> {
  const result = {} as Record<Service, HospitalCapability>;
  for (const service of SERVICE_NAMES) {
    const override = { ...fresh, ...overrides[service] };
    const status = override.status ?? "available";
    const shouldVerify = override.verified ?? true;
    const ageRatio = override.ageRatio ?? 0.2;
    result[service] = {
      service,
      status,
      verifier: "seed",
      verified_at: shouldVerify ? new Date(now - ageRatio * SERVICE_TTL[service] * 60000).toISOString() : null,
      ttl_minutes: SERVICE_TTL[service],
    };
  }
  return result;
}

export function createSeedHospitals(now = Date.now()): Hospital[] {
  const base = [
    { id: "aiims-bhubaneswar", name: "AIIMS Bhubaneswar", lat: 20.2286, lon: 85.8289, segment: "Bhubaneswar" },
    { id: "capital-bhubaneswar", name: "Capital Hospital Bhubaneswar", lat: 20.266, lon: 85.84, segment: "Bhubaneswar" },
    { id: "kims-bhubaneswar", name: "KIMS Bhubaneswar", lat: 20.244, lon: 85.785, segment: "Bhubaneswar" },
    { id: "sum-ultimate", name: "Sum Ultimate Medicare", lat: 20.3, lon: 85.82, segment: "Bhubaneswar" },
    { id: "scb-cuttack", name: "SCB Medical College Cuttack", lat: 20.465, lon: 85.883, segment: "Cuttack" },
    { id: "ashwini-cuttack", name: "Ashwini Hospital Cuttack", lat: 20.475, lon: 85.865, segment: "Cuttack" },
    { id: "khordha-dhh", name: "Khordha District Headquarters Hospital", lat: 20.183, lon: 85.616, segment: "Khordha" },
    { id: "tangi-chc", name: "Tangi Community Health Centre", lat: 20.15, lon: 85.55, segment: "Tangi" },
  ] as const;

  const overrides: Record<string, Partial<CapabilitySeed>> = {
    "aiims-bhubaneswar": {
      CT: { status: "available", ageRatio: 0.25 },
      Neurosurgery: unavailable,
      ICU: { status: "available", ageRatio: 0.7 },
      BloodBank: { status: "available", ageRatio: 0.85 },
      Burns: unavailable,
    },
    "capital-bhubaneswar": {
      CT: { status: "available", ageRatio: 1.25 },
      Orthopaedics: { status: "available", ageRatio: 0.65 },
      TraumaBay: { status: "available", ageRatio: 0.75 },
      Burns: unknown,
      Paediatric: unknown,
    },
    "kims-bhubaneswar": {
      CT: { status: "available", ageRatio: 0.2 },
      Neurosurgery: { status: "available", ageRatio: 0.25 },
      Orthopaedics: { status: "available", ageRatio: 0.2 },
      BloodBank: { status: "available", ageRatio: 0.25 },
      ICU: { status: "available", ageRatio: 0.3 },
      Burns: { status: "available", ageRatio: 0.55 },
      Paediatric: { status: "available", ageRatio: 0.2 },
      TraumaBay: { status: "available", ageRatio: 0.2 },
    },
    "sum-ultimate": Object.fromEntries(SERVICE_NAMES.map((service) => [service, { status: "available", ageRatio: 0.15 }])),
    "scb-cuttack": {
      CT: { status: "available", ageRatio: 0.7 },
      ICU: { status: "available", ageRatio: 1.5 },
      Burns: { status: "available", ageRatio: 0.8 },
      Neurosurgery: { status: "available", ageRatio: 0.3 },
      Paediatric: { status: "available", ageRatio: 0.4 },
    },
    "ashwini-cuttack": {
      CT: { status: "available", ageRatio: 0.9 },
      Neurosurgery: unavailable,
      BloodBank: { status: "available", ageRatio: 1.1 },
      Burns: unavailable,
      Paediatric: unknown,
      TraumaBay: { status: "available", ageRatio: 0.4 },
    },
    "khordha-dhh": {
      CT: { status: "available", ageRatio: 0.6 },
      Neurosurgery: unavailable,
      ICU: unknown,
      Burns: unavailable,
      TraumaBay: { status: "available", ageRatio: 0.7 },
      Paediatric: { status: "available", ageRatio: 0.4 },
    },
    "tangi-chc": {
      CT: unknown,
      Neurosurgery: unavailable,
      Orthopaedics: { status: "available", ageRatio: 0.8 },
      BloodBank: unknown,
      ICU: unavailable,
      Burns: unavailable,
      TraumaBay: { status: "available", ageRatio: 1.2 },
      Paediatric: { status: "available", ageRatio: 0.3 },
    },
  };

  return base.map((hospital) => ({
    ...hospital,
    capabilities: capabilities(now, overrides[hospital.id] ?? {}),
    seed_notice: CAPABILITY_SEED_NOTICE,
  }));
}

export function blankCapability(service: Service): HospitalCapability {
  return { service, status: "unknown", verifier: "seed", verified_at: null, ttl_minutes: SERVICE_TTL[service] };
}
