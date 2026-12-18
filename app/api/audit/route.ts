import { NextResponse } from "next/server";
import { verifyAuditChain } from "@/lib/audit";
import { MANDATORY_BANNER } from "@/lib/constants";
import { listAuditEvents } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const incidentId = new URL(request.url).searchParams.get("incident_id");
  const allEvents = await listAuditEvents();
  const verification = verifyAuditChain(allEvents);
  const events = incidentId ? allEvents.filter((event) => event.incident_id === incidentId) : allEvents;
  return NextResponse.json({
    events,
    ...verification,
    scope: incidentId ? "global chain verified; events filtered by incident" : "global chain",
    banner: MANDATORY_BANNER,
  });
}
