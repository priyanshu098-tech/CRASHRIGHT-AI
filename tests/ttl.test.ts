import { describe, expect, it } from "vitest";
import { getTtlSnapshot } from "@/lib/ttl";

const NOW = Date.UTC(2026, 0, 1);
const capability = (ageMinutes: number | null, ttl = 240, status: "available" | "unavailable" | "unknown" = "available") => ({
  status,
  ttl_minutes: ttl,
  verified_at: ageMinutes === null ? null : new Date(NOW - ageMinutes * 60000).toISOString(),
});

describe("per-field TTL", () => {
  it("treats ratio greater than one as expired", () => {
    const result = getTtlSnapshot(capability(241), NOW);
    expect(result.age_ratio).toBeGreaterThan(1);
    expect(result.expired).toBe(true);
    expect(result.effective_status).toBe("expired");
    expect(result.staleness_penalty).toBe(10);
  });

  it("charges a larger penalty for stale fields than fresh fields", () => {
    const fresh = getTtlSnapshot(capability(30), NOW);
    const amber = getTtlSnapshot(capability(180), NOW);
    const expired = getTtlSnapshot(capability(300), NOW);
    expect(fresh.staleness_penalty).toBe(0);
    expect(amber.staleness_penalty).toBeGreaterThan(fresh.staleness_penalty);
    expect(expired.staleness_penalty).toBeGreaterThan(amber.staleness_penalty);
  });

  it("uses the inclusive 0.5 to 1 age-ratio band without expiring at exactly 1", () => {
    expect(getTtlSnapshot(capability(120), NOW).staleness_penalty).toBe(1.5);
    const atTtl = getTtlSnapshot(capability(240), NOW);
    expect(atTtl.expired).toBe(false);
    expect(atTtl.staleness_penalty).toBe(3);
  });

  it("treats an unknown verified_at as unknown with a 10-minute penalty", () => {
    const result = getTtlSnapshot(capability(null), NOW);
    expect(result.effective_status).toBe("unknown");
    expect(result.age_ratio).toBeNull();
    expect(result.staleness_penalty).toBe(10);
  });
});
