import type { AgeBand, CriticalInput, HelmetStatus, Mechanism, TriState } from "./types";

export type SmsParseResult =
  | {
      ok: true;
      mechanism: Mechanism;
      critical: CriticalInput;
      injured_count: 1 | 2 | 3;
      age_band: AgeBand;
      helmet_status: HelmetStatus;
      missing_evidence: string[];
      grammar: string;
    }
  | { ok: false; error: string; grammar: string };

export const SMS_GRAMMAR = "mechanism responding injured_count [bleeding trapped fire age helmet]; mechanism 1–5, tri-state 1=yes/2=no/3=unknown, count 1/2/3=1/2/3+";
const mechanisms: Mechanism[] = ["two_wheeler", "car_jeep", "bus_truck", "pedestrian_hit", "other"];
const ages: AgeBand[] = ["adult", "child", "older", "unknown"];

function triState(code: string | undefined, field: string): TriState | { error: string } {
  if (code === undefined || code === "3") return "unknown";
  if (code === "1") return true;
  if (code === "2") return false;
  return { error: `${field} must use code 1, 2, or 3` };
}

export function parseSms(text: string): SmsParseResult {
  const tokens = text.trim().split(/[\s,;-]+/).filter(Boolean);
  if (tokens.length < 3 || tokens.length > 8) return { ok: false, error: "Enter 3 to 8 numeric codes", grammar: SMS_GRAMMAR };
  if (tokens.some((token) => !/^\d+$/.test(token))) return { ok: false, error: "Only numeric SMS codes are accepted", grammar: SMS_GRAMMAR };

  const mechanismCode = Number(tokens[0]);
  if (mechanismCode < 1 || mechanismCode > 5) return { ok: false, error: "Mechanism code must be 1 to 5", grammar: SMS_GRAMMAR };
  const countCode = Number(tokens[2]);
  if (countCode < 1 || countCode > 3) return { ok: false, error: "Injured count code must be 1, 2, or 3", grammar: SMS_GRAMMAR };

  const responding = triState(tokens[1], "responding");
  const bleeding = triState(tokens[3], "bleeding");
  const trapped = triState(tokens[4], "trapped");
  const fire = triState(tokens[5], "fire");
  for (const value of [responding, bleeding, trapped, fire]) {
    if (typeof value === "object") return { ok: false, error: value.error, grammar: SMS_GRAMMAR };
  }

  const ageCode = tokens[6] === undefined ? 4 : Number(tokens[6]);
  if (ageCode < 1 || ageCode > 4) return { ok: false, error: "Age code must be 1 to 4", grammar: SMS_GRAMMAR };
  const helmetCode = tokens[7] === undefined ? 3 : Number(tokens[7]);
  if (helmetCode < 1 || helmetCode > 3) return { ok: false, error: "Helmet code must be 1 to 3", grammar: SMS_GRAMMAR };
  const helmetStatus: HelmetStatus = helmetCode === 1 ? "yes" : helmetCode === 2 ? "no" : "unknown";
  const critical: CriticalInput = {
    responding: responding as TriState,
    heavy_bleeding: bleeding as TriState,
    trapped: trapped as TriState,
    fire: fire as TriState,
    none: false,
  };
  const missing_evidence: string[] = [];
  if (critical.responding === "unknown") missing_evidence.push("responding status unknown");
  if (critical.heavy_bleeding === "unknown") missing_evidence.push("bleeding status unknown");
  if (critical.trapped === "unknown") missing_evidence.push("trapped status unknown");
  if (critical.fire === "unknown") missing_evidence.push("fire status unknown");
  if (mechanisms[mechanismCode - 1] === "two_wheeler" && helmetStatus === "unknown") missing_evidence.push("helmet status unknown");

  return {
    ok: true,
    mechanism: mechanisms[mechanismCode - 1],
    critical,
    injured_count: countCode as 1 | 2 | 3,
    age_band: ages[ageCode - 1],
    helmet_status: helmetStatus,
    missing_evidence,
    grammar: SMS_GRAMMAR,
  };
}
