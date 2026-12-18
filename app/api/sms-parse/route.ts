import { NextResponse } from "next/server";
import { MANDATORY_BANNER } from "@/lib/constants";
import { parseSms } from "@/lib/smsParser";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { text?: unknown };
    if (typeof body.text !== "string" || body.text.length > 500) {
      return NextResponse.json({ ok: false, error: "text must be a string of at most 500 characters" }, { status: 400 });
    }
    const parsed = parseSms(body.text);
    return NextResponse.json({ ...parsed, banner: MANDATORY_BANNER }, { status: parsed.ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }
}
