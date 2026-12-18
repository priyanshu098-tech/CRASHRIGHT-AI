import { describe, expect, it } from "vitest";
import { SERVICE_TTL } from "@/lib/constants";
import { rankHospitals } from "@/lib/routing";
import { SERVICE_NAMES } from "@/lib/types";
import type { Hospital, Need, Service, Strength } from "@/lib/types";

const NOW = Date.UTC(2026, 0, 1);

function hospital(id: string, overrides: Partial<Record<Service, { status?: "available" | "unavailable" | "unknown"; ageRatio?: number }>> = {}): Hospital {
  const capabilities = Object.fromEntries(SERVICE_NAMES.map((service) => {
    const override = overrides[service] ?? {};
    const ageRatio = override.ageRatio ?? 0.1;
    return [service, {
      service,
      status: override.status ?? "available",
      verifier: "test",
      verified_at: new Date(NOW - SERVICE_TTL[service] * ageRatio * 60000).toISOString(),
      ttl_minutes: SERVICE_TTL[service],
    }];
  })) as Hospital["capabilities"];
  return { id, name: id, lat: 20.25, lon: 85.82, segment: "Bhubaneswar", capabilities, seed_notice: "PoC seed data — verify with hospital" };
}

const need = (service: Service, strength: Strength = "HIGH"): Need => ({ service, strength, reason: "test rule", missing_evidence: [] });
const travel = (values: Record<string, number>) => values;

describe("routing formula", () => {
  it("ranks a closer stale hospital below a farther fresh hospital for a relevant HIGH need", () => {
    const near = hospital("near", { Orthopaedics: { ageRatio: 1.2 } });
    const far = hospital("far");
    const result = rankHospitals({ needs: [need("Orthopaedics")], hospitals: [near, far], travel_min: travel({ near: 5, far: 20 }), now: NOW });
    expect(result.ranked[0].hospital_id).toBe("far");
    expect(result.ranked.find((rank) => rank.hospital_id === "near")!.total_cost).toBeGreaterThan(20);
  });

  it("blocks a critical-capability-missing hospital when an alternative is within the Golden Hour", () => {
    const near = hospital("near", { CT: { status: "unavailable" } });
    const far = hospital("far");
    const result = rankHospitals({ needs: [need("CT")], hospitals: [near, far], travel_min: travel({ near: 5, far: 20 }), now: NOW });
    expect(result.blocked[0].hospital_id).toBe("near");
    expect(result.blocked[0].block_reason).toBe("blocked — only allowed if no alternative");
    expect(result.blocked[0].needs[0].mismatch_penalty).toBe(25);
    expect(result.recommended_hospital_id).toBe("far");
  });

  it("uses the specific 18-minute HIGH unknown penalty and a verification flag", () => {
    const unknown = hospital("unknown", { CT: { status: "unknown" } });
    const alternative = hospital("alternative");
    const result = rankHospitals({ needs: [need("CT")], hospitals: [unknown, alternative], travel_min: travel({ unknown: 5, alternative: 20 }), now: NOW });
    const row = result.blocked[0].needs[0];
    expect(row.mismatch_penalty).toBe(18);
    expect(row.flags).toContain("capability unknown (must verify)");
  });

  it("prefers the nearest stabilisation-capable hospital for an unstable case even when farther", () => {
    const near = hospital("near", { BloodBank: { status: "unavailable" } });
    const farther = hospital("farther");
    const result = rankHospitals({ needs: [], hospitals: [near, farther], travel_min: travel({ near: 5, farther: 20 }), now: NOW, unstable: true });
    expect(result.recommended_hospital_id).toBe("farther");
    expect(result.ranked[0].stabilisation_capable).toBe(true);
  });

  it("flags Golden Hour exceeded stabilisation fallback and prepares transfer wording", () => {
    const near = hospital("near", { TraumaBay: { status: "unavailable" } });
    const far = hospital("far");
    const result = rankHospitals({ needs: [], hospitals: [near, far], travel_min: travel({ near: 5, far: 75 }), now: NOW, unstable: true });
    expect(result.recommended_hospital_id).toBe("far");
    expect(result.ranked[0].flags).toContain("Golden Hour exceeded — stabilisation destination; prepare transfer");
  });

  it("sets a Golden Hour flag from travel time without automatically disqualifying", () => {
    const only = hospital("only");
    const result = rankHospitals({ needs: [], hospitals: [only], travel_min: travel({ only: 61 }), now: NOW });
    expect(result.ranked[0].golden_hour_exceeded).toBe(true);
    expect(result.ranked[0].blocked).toBe(false);
    expect(result.ranked[0].flags).toContain("Golden Hour exceeded");
  });

  it("caps aggregate mismatch and staleness penalties", () => {
    const limited = hospital("limited", Object.fromEntries(SERVICE_NAMES.map((service) => [service, { status: "unavailable" as const, ageRatio: 1.2 }])));
    const alternative = hospital("alternative");
    const needs = SERVICE_NAMES.map((service) => need(service));
    const result = rankHospitals({ needs, hospitals: [limited, alternative], travel_min: travel({ limited: 1, alternative: 90 }), now: NOW, golden_hour_min: 60 });
    const scored = [...result.ranked, ...result.blocked].find((rank) => rank.hospital_id === "limited")!;
    expect(scored.mismatch_penalty).toBe(50);
    expect(scored.staleness_penalty).toBe(30);
  });
});
