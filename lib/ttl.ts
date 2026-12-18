import { EXPIRED_FIELD_PENALTY, UNKNOWN_VERIFIED_AT_PENALTY } from "./constants";
import type { CapabilityStatus, EffectiveStatus, HospitalCapability } from "./types";

export interface TtlSnapshot {
  age_min: number | null;
  age_ratio: number | null;
  remaining_ratio: number | null;
  effective_status: EffectiveStatus;
  expired: boolean;
  staleness_penalty: number;
}

export function getTtlSnapshot(
  capability: Pick<HospitalCapability, "verified_at" | "ttl_minutes" | "status">,
  now: number | string | Date = Date.now(),
): TtlSnapshot {
  const nowMs = now instanceof Date ? now.getTime() : typeof now === "number" ? now : Date.parse(now);
  const verifiedMs = capability.verified_at ? Date.parse(capability.verified_at) : Number.NaN;
  if (!Number.isFinite(verifiedMs) || !Number.isFinite(nowMs) || capability.ttl_minutes <= 0) {
    return {
      age_min: null,
      age_ratio: null,
      remaining_ratio: null,
      effective_status: "unknown",
      expired: false,
      staleness_penalty: UNKNOWN_VERIFIED_AT_PENALTY,
    };
  }

  const ageMin = Math.max(0, (nowMs - verifiedMs) / 60000);
  const ratio = ageMin / capability.ttl_minutes;
  const expired = ratio > 1;
  const effectiveStatus: EffectiveStatus = expired ? "expired" : (capability.status as CapabilityStatus);
  let penalty = 0;
  if (expired) penalty = EXPIRED_FIELD_PENALTY;
  else if (ratio >= 0.5) penalty = 3 * ratio;

  return {
    age_min: ageMin,
    age_ratio: ratio,
    remaining_ratio: Math.max(0, 1 - ratio),
    effective_status: effectiveStatus,
    expired,
    staleness_penalty: penalty,
  };
}

export function isEffectivelyAvailable(capability: HospitalCapability | undefined, now: number | string | Date = Date.now()): boolean {
  if (!capability) return false;
  return getTtlSnapshot(capability, now).effective_status === "available";
}

export function freshnessColor(snapshot: TtlSnapshot): "emerald" | "amber" | "crimson" | "muted" {
  if (snapshot.effective_status === "unknown") return "muted";
  if (snapshot.expired) return "crimson";
  const remaining = snapshot.remaining_ratio ?? 0;
  if (remaining > 0.5) return "emerald";
  if (remaining >= 0.2) return "amber";
  return "crimson";
}
