import { describe, expect, it } from "vitest";
import { MANDATORY_BANNER, SIMULATION_LABEL } from "@/lib/constants";
import { runSimulation } from "@/lib/simulation";

describe("deterministic simulated benchmark", () => {
  it("returns identical JSON for seed 108 on repeated runs", () => {
    const first = runSimulation(108, 100);
    const second = runSimulation(108, 100);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it("keeps every metric in range and includes counts and the simulated label", () => {
    const result = runSimulation(108, 100);
    expect(result.label).toBe(SIMULATION_LABEL);
    expect(result.label).toBe("SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION");
    expect(result.banner).toBe(MANDATORY_BANNER);
    expect(result.counts.cases).toBe(100);
    expect(result.case_table).toHaveLength(100);
    for (const value of Object.values(result.metrics)) expect(value).toBeGreaterThanOrEqual(0);
    expect(result.metrics.mismatch_avoided_pct).toBeLessThanOrEqual(100);
    expect(result.metrics.golden_hour_violation_pct).toBeLessThanOrEqual(100);
    expect(result.metrics.simulated_transfer_risk_exposure_reduction_pct).toBeLessThanOrEqual(100);
  });

  it("uses stable case identifiers and explicit surrogate definitions", () => {
    const result = runSimulation(108, 100);
    expect(new Set(result.case_table.map((item) => item.case_id)).size).toBe(100);
    expect(result.metric_definitions.simulated_transfer_risk_exposure_reduction_pct).toContain("SIMULATED SURROGATE");
    expect(result.metric_definitions.simulated_transfer_risk_exposure_reduction_pct).toContain("not a measured clinical outcome");
  });
});
