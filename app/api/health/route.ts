import { NextResponse } from "next/server";
import { APP_VERSION } from "@/lib/constants";
import { getStoreKind } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const store = await getStoreKind();
  return NextResponse.json({ ok: true, time: new Date().toISOString(), version: APP_VERSION, store });
}
