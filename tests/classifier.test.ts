import { describe, expect, it } from "vitest";
import { classifyIncident, parseIntakeInput } from "@/lib/classifier";
import type { IntakeInput } from "@/lib/types";

const base: IntakeInput = {
  mechanism: "bus_truck",
  critical: { responding: false, heavy_bleeding: false, trapped: false, fire: false, none: false },
  injured_count: 1,
  age_band: "adult",
  helmet_status: "unknown",
  location: { lat: 20.25, lon: 85.82, landmark: "NH-16 synthetic origin" },
};

describe("transparent classifier", () => {
  it("maps bus_truck with responding false to CT HIGH and Neurosurgery HIGH", () => {
    const result = classifyIncident(base);
    expect(result.needs.find((need) => need.service === "CT")?.strength).toBe("HIGH");
    expect(result.needs.find((need) => need.service === "Neurosurgery")?.strength).toBe("HIGH");
  });

  it("surfaces unknown critical evidence and labels uncertainty-only needs MEDIUM", () => {
    const result = classifyIncident({
      ...base,
      mechanism: "other",
      critical: { responding: "unknown", heavy_bleeding: "unknown", trapped: "unknown", fire: "unknown", none: false },
    });
    expect(result.missing_evidence).toEqual(expect.arrayContaining(["responding status unknown", "bleeding status unknown", "trapped status unknown", "fire status unknown"]));
    expect(result.needs.find((need) => need.service === "BloodBank")?.strength).toBe("MEDIUM");
    expect(result.needs.find((need) => need.service === "Burns")?.strength).toBe("MEDIUM");
  });

  it("does not silently lower an independent HIGH rule when other evidence is unknown", () => {
    const result = classifyIncident({
      ...base,
      mechanism: "two_wheeler",
      critical: { ...base.critical, responding: true, heavy_bleeding: "unknown" },
      helmet_status: "unknown",
    });
    expect(result.needs.find((need) => need.service === "Orthopaedics")?.strength).toBe("HIGH");
    expect(result.missing_evidence).toContain("helmet status unknown");
    expect(result.missing_evidence).toContain("bleeding status unknown");
  });

  it("flags mass casualty and applies fire, child, and count rules", () => {
    const result = classifyIncident({
      ...base,
      critical: { ...base.critical, responding: true, fire: true },
      injured_count: 3,
      age_band: "child",
    });
    expect(result.mass_casualty).toBe(true);
    expect(result.needs.find((need) => need.service === "Burns")?.strength).toBe("HIGH");
    expect(result.needs.find((need) => need.service === "Paediatric")?.strength).toBe("HIGH");
    expect(result.needs.find((need) => need.service === "ICU")?.strength).toBe("HIGH");
  });

  it("normalises input and discards unexpected identity fields", () => {
    const parsed = parseIntakeInput({ ...base, patient_name: "not retained", phone: "not retained" });
    expect(parsed.mechanism).toBe("bus_truck");
    expect(JSON.stringify(parsed)).not.toContain("patient_name");
    expect(JSON.stringify(parsed)).not.toContain("not retained");
    expect(() => parseIntakeInput({ ...base, location: { landmark: "AIIMS geographic seed — synthetic demo origin" } })).not.toThrow();
  });
});
