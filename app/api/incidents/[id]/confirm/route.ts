import { NextResponse } from "next/server";
import { MANDATORY_BANNER, OVERRIDE_REASONS } from "@/lib/constants";
import { buildHandoff } from "@/lib/format";
import { appendAuditEvent, getIncident, listHospitals, updateIncident } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json() as { hospital_id?: string; override_reason?: string };
    if (!body.hospital_id) return NextResponse.json({ error: "hospital_id is required", banner: MANDATORY_BANNER }, { status: 400 });
    const incident = await getIncident(id);
    if (!incident) return NextResponse.json({ error: "Incident not found", banner: MANDATORY_BANNER }, { status: 404 });
    if (!incident.latest_ranking) return NextResponse.json({ error: "Rank the incident before confirmation", banner: MANDATORY_BANNER }, { status: 409 });
    const hospitals = await listHospitals();
    const hospital = hospitals.find((item) => item.id === body.hospital_id);
    if (!hospital) return NextResponse.json({ error: "Hospital not found", banner: MANDATORY_BANNER }, { status: 404 });
    const allRanks = [...incident.latest_ranking.ranked, ...incident.latest_ranking.blocked];
    const selectedRank = allRanks.find((rank) => rank.hospital_id === hospital.id);
    if (!selectedRank) return NextResponse.json({ error: "Selected hospital is absent from the latest ranking", banner: MANDATORY_BANNER }, { status: 400 });
    const reason = body.override_reason?.trim() ?? "";
    const override = selectedRank.hospital_id !== incident.latest_ranking.recommended_hospital_id || selectedRank.blocked || Boolean(reason);
    if (override && !reason) {
      return NextResponse.json({ error: "override_reason_required", message: "A reason code is required when overriding the recommendation or selecting a blocked hospital.", banner: MANDATORY_BANNER }, { status: 400 });
    }
    if (reason && !OVERRIDE_REASONS.includes(reason as (typeof OVERRIDE_REASONS)[number])) {
      return NextResponse.json({ error: "override_reason_invalid", banner: MANDATORY_BANNER }, { status: 400 });
    }

    const confirmedAt = new Date().toISOString();
    const confirmationEvent = await appendAuditEvent(id, override ? "routing_override" : "routing_confirmed", {
      hospital_id: hospital.id,
      recommended_hospital_id: incident.latest_ranking.recommended_hospital_id,
      override,
      override_reason: override ? reason : null,
    }, confirmedAt);
    incident.status = "confirmed";
    incident.confirmed_hospital_id = hospital.id;
    incident.override_reason = override ? reason : undefined;
    incident.handoff = buildHandoff({
      incident,
      hospital,
      rank: selectedRank,
      confirmedAt,
      override,
      overrideReason: override ? reason : null,
      auditSeq: confirmationEvent.seq,
    });
    await updateIncident(incident);
    await appendAuditEvent(id, "handoff_generated", { hospital_id: hospital.id, confirmation_audit_seq: confirmationEvent.seq }, confirmedAt);
    return NextResponse.json(incident.handoff, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Confirmation failed", banner: MANDATORY_BANNER }, { status: 400 });
  }
}
