import { NextResponse } from "next/server";
import { MANDATORY_BANNER } from "@/lib/constants";
import { getHandoff } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const handoff = await getHandoff(id);
  if (!handoff) return NextResponse.json({ error: "Handoff not found. Confirm a ranked destination first.", banner: MANDATORY_BANNER }, { status: 404 });
  return NextResponse.json(handoff);
}
