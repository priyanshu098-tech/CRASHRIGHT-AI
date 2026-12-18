import { NextResponse } from "next/server";
import { EVIDENCE_LEDGER, JUDGE_ATTACKS } from "@/lib/constants";

export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json({ ...EVIDENCE_LEDGER, judge_attacks: JUDGE_ATTACKS });
}
