import { describe, expect, it } from "vitest";
import { parseSms } from "@/lib/smsParser";

describe("synthetic SMS numeric grammar", () => {
  it("maps 1 2 3 to two-wheeler, responding no, and injured count 3+", () => {
    const result = parseSms("1 2 3");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mechanism).toBe("two_wheeler");
    expect(result.critical.responding).toBe(false);
    expect(result.injured_count).toBe(3);
    expect(result.critical.heavy_bleeding).toBe("unknown");
    expect(result.missing_evidence).toContain("helmet status unknown");
  });

  it("parses all eight optional positions deterministically", () => {
    const result = parseSms("3 1 2 1 2 3 2 1");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mechanism).toBe("bus_truck");
    expect(result.critical).toEqual({ responding: true, heavy_bleeding: true, trapped: false, fire: "unknown", none: false });
    expect(result.age_band).toBe("child");
    expect(result.helmet_status).toBe("yes");
  });

  it("returns an error for invalid codes and non-numeric input", () => {
    expect(parseSms("1 9 3").ok).toBe(false);
    expect(parseSms("1 two 3").ok).toBe(false);
    expect(parseSms("1 2").ok).toBe(false);
  });
});
