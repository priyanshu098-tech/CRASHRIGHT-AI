import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { classifyIncident, parseIntakeInput } from "@/lib/classifier";
import { MANDATORY_BANNER } from "@/lib/constants";
import { appendAuditEvent, insertIncident } from "@/lib/store";
import type { Incident, IntakeSource } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const input = parseIntakeInput(body);
    const source = body.source as IntakeSource;
    if (!["web", "sms", "operator"].includes(source)) return NextResponse.json({ error: "source must be web, sms, or operator" }, { status: 400 });
    const classification = classifyIncident(input);
    const incident: Incident = {
      incident_id: `CR-${randomUUID()}`,
      created_at: new Date().toISOString(),
      input,
      source,
      needs: classification.needs,
      missing_evidence: classification.missing_evidence,
      mass_casualty: classification.mass_casualty,
      status: "intake",
    };
    await insertIncident(incident);
    await appendAuditEvent(incident.incident_id, "intake_created", {
      source,
      mechanism: input.mechanism,
      injured_count: input.injured_count,
      mass_casualty: incident.mass_casualty,
      need_services: incident.needs.map((need) => need.service),
    });
    return NextResponse.json({
      incident_id: incident.incident_id,
      needs: incident.needs,
      missing_evidence: incident.missing_evidence,
      mass_casualty: incident.mass_casualty,
      banner: MANDATORY_BANNER,
    }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid intake";
    return NextResponse.json({ error: message, banner: MANDATORY_BANNER }, { status: 400 });
  }
}
