import { NextResponse } from "next/server";
import { MANDATORY_BANNER } from "@/lib/constants";
import { getTravelMatrix } from "@/lib/osrm";
import { isUnstableInput, rankHospitals } from "@/lib/routing";
import { appendAuditEvent, getIncident, listHospitals, updateIncident } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { incident_id?: string; origin_lat?: number; origin_lon?: number; now?: string | number };
    if (!body.incident_id) return NextResponse.json({ error: "incident_id is required" }, { status: 400 });
    const incident = await getIncident(body.incident_id);
    if (!incident) return NextResponse.json({ error: "Incident not found", banner: MANDATORY_BANNER }, { status: 404 });
    const originLat = body.origin_lat ?? incident.input.location.lat;
    const originLon = body.origin_lon ?? incident.input.location.lon;
    if (!Number.isFinite(originLat) || !Number.isFinite(originLon)) {
      return NextResponse.json({ error: "origin_lat and origin_lon are required for ranking", banner: MANDATORY_BANNER }, { status: 400 });
    }
    const now = body.now === undefined ? Date.now() : typeof body.now === "number" ? body.now : Date.parse(body.now);
    if (!Number.isFinite(now)) return NextResponse.json({ error: "now is invalid" }, { status: 400 });
    const hospitals = await listHospitals();
    const matrix = await getTravelMatrix(Number(originLat), Number(originLon), hospitals);
    const ranking = rankHospitals({
      incident_id: incident.incident_id,
      needs: incident.needs,
      hospitals,
      travel_min: matrix.travel_min,
      distance_km: matrix.distance_km,
      now,
      unstable: isUnstableInput(incident.input.critical),
      travel_source: matrix.source,
    });
    incident.latest_ranking = ranking;
    incident.status = "ranked";
    await updateIncident(incident);
    await appendAuditEvent(incident.incident_id, "routing_ranked", {
      recommended_hospital_id: ranking.recommended_hospital_id,
      travel_source: ranking.travel_source,
      ranked_count: ranking.ranked.length,
      blocked_count: ranking.blocked.length,
      golden_hour_min: ranking.golden_hour_min,
    });
    return NextResponse.json(ranking);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ranking failed", banner: MANDATORY_BANNER }, { status: 400 });
  }
}
