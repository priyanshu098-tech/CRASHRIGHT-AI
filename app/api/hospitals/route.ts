import { NextResponse } from "next/server";
import { CAPABILITY_SEED_NOTICE, MANDATORY_BANNER } from "@/lib/constants";
import { getStoreKind, listHospitals } from "@/lib/store";
import { getTtlSnapshot } from "@/lib/ttl";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const hospitals = await listHospitals();
  const now = Date.now();
  const store = await getStoreKind(false);
  return NextResponse.json({
    hospitals: hospitals.map((hospital) => ({
      ...hospital,
      capabilities: Object.fromEntries(Object.entries(hospital.capabilities).map(([service, capability]) => {
        const ttl = getTtlSnapshot(capability, now);
        return [service, {
          ...capability,
          age_min: ttl.age_min,
          age_ratio: ttl.age_ratio,
          remaining_ratio: ttl.remaining_ratio,
          effective_status: ttl.effective_status,
        }];
      })),
    })),
    store,
    seed_notice: CAPABILITY_SEED_NOTICE,
    banner: MANDATORY_BANNER,
    time: new Date(now).toISOString(),
  });
}
