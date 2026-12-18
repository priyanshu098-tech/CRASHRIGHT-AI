import { NextResponse } from "next/server";
import { appendAuditEvent, listHospitals, updateCapability } from "@/lib/store";
import { SERVICE_NAMES } from "@/lib/types";
import type { Service } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { hospital_id?: string; service?: Service; age_minutes?: number };
    if (!body.hospital_id || !body.service || !SERVICE_NAMES.includes(body.service)) return NextResponse.json({ error: "hospital_id and valid service are required" }, { status: 400 });
    const hospitals = await listHospitals();
    const hospital = hospitals.find((item) => item.id === body.hospital_id);
    if (!hospital) return NextResponse.json({ error: "Hospital not found" }, { status: 404 });
    const current = hospital.capabilities[body.service];
    const age = body.age_minutes ?? current.ttl_minutes + 1;
    if (!Number.isFinite(age) || age <= 0 || age > 1000000) return NextResponse.json({ error: "age_minutes is invalid" }, { status: 400 });
    const capability = { ...current, verified_at: new Date(Date.now() - age * 60000).toISOString() };
    await updateCapability(hospital.id, capability);
    await appendAuditEvent(`HOSPITAL:${hospital.id}`, "demo_expiry", { hospital_id: hospital.id, service: body.service, age_minutes: age });
    return NextResponse.json({ ok: true, capability });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Demo expiry failed" }, { status: 400 });
  }
}
