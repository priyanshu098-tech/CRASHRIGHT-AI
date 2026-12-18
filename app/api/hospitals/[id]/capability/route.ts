import { NextResponse } from "next/server";
import { MANDATORY_BANNER } from "@/lib/constants";
import { appendAuditEvent, listHospitals, updateCapability } from "@/lib/store";
import { SERVICE_NAMES } from "@/lib/types";
import type { Service } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json() as { service?: Service; status?: string; verifier?: string; ttl_minutes?: number; verified_at?: string };
    if (!body.service || !SERVICE_NAMES.includes(body.service)) return NextResponse.json({ error: "service is invalid" }, { status: 400 });
    if (!body.status || !["available", "unavailable", "unknown"].includes(body.status)) return NextResponse.json({ error: "status is invalid" }, { status: 400 });
    const verifier = body.verifier?.trim() ?? "";
    if (!/^[a-z0-9_.-]{2,80}$/.test(verifier)) return NextResponse.json({ error: "verifier must be a lowercase role code without personal names" }, { status: 400 });
    const hospitals = await listHospitals();
    const hospital = hospitals.find((item) => item.id === id);
    if (!hospital) return NextResponse.json({ error: "Hospital not found" }, { status: 404 });
    const existing = hospital.capabilities[body.service];
    const verifiedAt = body.verified_at ?? new Date().toISOString();
    if (!Number.isFinite(Date.parse(verifiedAt))) return NextResponse.json({ error: "verified_at is invalid" }, { status: 400 });
    const ttl = body.ttl_minutes ?? existing?.ttl_minutes ?? 60;
    if (!Number.isInteger(ttl) || ttl < 1 || ttl > 10080) return NextResponse.json({ error: "ttl_minutes must be an integer from 1 to 10080" }, { status: 400 });
    const capability = { service: body.service, status: body.status as "available" | "unavailable" | "unknown", verifier, verified_at: verifiedAt, ttl_minutes: ttl };
    await updateCapability(id, capability);
    const event = await appendAuditEvent(`HOSPITAL:${id}`, "hospital_verified", {
      hospital_id: id,
      service: body.service,
      status: capability.status,
      verifier,
      ttl_minutes: ttl,
    });
    return NextResponse.json({ ok: true, capability, audit_seq: event.seq, banner: MANDATORY_BANNER });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Capability update failed", banner: MANDATORY_BANNER }, { status: 400 });
  }
}
