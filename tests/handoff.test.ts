import { beforeEach, describe, expect, it } from "vitest";
import { POST as confirmPost } from "@/app/api/incidents/[id]/confirm/route";
import { GET as healthGet } from "@/app/api/health/route";
import { verifyAuditChain } from "@/lib/audit";
import { classifyIncident } from "@/lib/classifier";
import { MANDATORY_BANNER } from "@/lib/constants";
import { buildHandoff } from "@/lib/format";
import { deterministicTravelMatrix } from "@/lib/osrm";
import { rankHospitals } from "@/lib/routing";
import { appendAuditEvent, getHandoff, insertIncident, listAuditEvents, listHospitals, resetMemoryStore, updateIncident } from "@/lib/store";
import type { Incident, IntakeInput } from "@/lib/types";

const NOW = Date.UTC(2026, 0, 1);
const input: IntakeInput = {
  mechanism: "car_jeep",
  critical: { responding: true, heavy_bleeding: false, trapped: false, fire: false, none: false },
  injured_count: 1,
  age_band: "adult",
  helmet_status: "unknown",
  location: { lat: 20.2286, lon: 85.8289, landmark: "Synthetic NH-16 origin" },
};

async function rankedIncident(): Promise<Incident> {
  const classification = classifyIncident(input);
  const incident: Incident = {
    incident_id: "CR-TEST-HANDOFF",
    created_at: new Date(NOW).toISOString(),
    input,
    source: "web",
    ...classification,
    status: "intake",
  };
  const hospitals = await listHospitals();
  const matrix = deterministicTravelMatrix(input.location.lat!, input.location.lon!, hospitals);
  incident.latest_ranking = rankHospitals({
    incident_id: incident.incident_id,
    needs: incident.needs,
    hospitals,
    travel_min: matrix.travel_min,
    distance_km: matrix.distance_km,
    now: NOW,
    travel_source: "fallback",
  });
  incident.status = "ranked";
  await insertIncident(incident);
  await updateIncident(incident);
  return incident;
}

function confirmRequest(incidentId: string, body: unknown): Promise<Response> {
  return confirmPost(new Request(`http://test.local/api/incidents/${incidentId}/confirm`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }), { params: Promise.resolve({ id: incidentId }) });
}

describe("handoff, confirmation, and health", () => {
  beforeEach(() => resetMemoryStore(NOW));

  it("includes the mandatory banner and no patient identity keys", async () => {
    const incident = await rankedIncident();
    const hospitals = await listHospitals();
    const hospital = hospitals[0];
    const rank = [...incident.latest_ranking!.ranked, ...incident.latest_ranking!.blocked].find((item) => item.hospital_id === hospital.id)!;
    const handoff = buildHandoff({ incident, hospital, rank, confirmedAt: new Date(NOW).toISOString(), override: false, overrideReason: null, auditSeq: 2 });
    expect(handoff.banner).toBe(MANDATORY_BANNER);
    const keys: string[] = [];
    const visit = (value: unknown) => {
      if (!value || typeof value !== "object") return;
      for (const [key, child] of Object.entries(value)) {
        keys.push(key);
        visit(child);
      }
    };
    visit(handoff);
    expect(keys.filter((key) => /patient.*name|phone|photo|plate/i.test(key))).toEqual([]);
    expect(JSON.stringify(handoff)).not.toContain("patient_name");
  });

  it("requires an override reason and creates handoff plus audit events", async () => {
    const incident = await rankedIncident();
    const ranking = incident.latest_ranking!;
    const alternative = [...ranking.ranked, ...ranking.blocked].find((rank) => rank.hospital_id !== ranking.recommended_hospital_id)!;
    const missingReason = await confirmRequest(incident.incident_id, { hospital_id: alternative.hospital_id });
    expect(missingReason.status).toBe(400);
    expect((await missingReason.json()).error).toBe("override_reason_required");

    const confirmed = await confirmRequest(incident.incident_id, { hospital_id: alternative.hospital_id, override_reason: "DISPATCHER_JUDGEMENT" });
    expect(confirmed.status).toBe(201);
    const handoff = await confirmed.json();
    expect(handoff.confirmation.status).toBe("override");
    expect(handoff.confirmation.override_reason).toBe("DISPATCHER_JUDGEMENT");
    expect(handoff.banner).toBe(MANDATORY_BANNER);
    expect((await getHandoff(incident.incident_id))?.incident_id).toBe(incident.incident_id);
    const events = await listAuditEvents();
    expect(events.some((event) => event.type === "routing_override")).toBe(true);
    expect(events.some((event) => event.type === "handoff_generated")).toBe(true);
    expect(verifyAuditChain(events).chain_valid).toBe(true);
  });

  it("confirms the recommendation without an override reason", async () => {
    const incident = await rankedIncident();
    const hospitalId = incident.latest_ranking!.recommended_hospital_id!;
    const response = await confirmRequest(incident.incident_id, { hospital_id: hospitalId });
    expect(response.status).toBe(201);
    expect((await response.json()).confirmation.status).toBe("confirmed");
  });

  it("returns ok from API health with the deterministic memory fallback", async () => {
    const response = await healthGet();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.store).toBe("memory");
    expect(body.version).toBeTruthy();
  });

  it("keeps audit payloads free of precise location", async () => {
    const incident = await rankedIncident();
    await appendAuditEvent(incident.incident_id, "test_event", { mechanism: incident.input.mechanism });
    const events = await listAuditEvents();
    expect(JSON.stringify(events)).not.toContain(String(input.location.lat));
    expect(JSON.stringify(events)).not.toContain(String(input.location.lon));
  });
});
