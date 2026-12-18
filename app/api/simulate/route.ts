import { NextResponse } from "next/server";
import { runSimulation } from "@/lib/simulation";
import { appendAuditEvent, saveSimulationRun } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function parameters(seedValue: unknown, casesValue: unknown): { seed: number; cases: number } {
  const seed = seedValue === undefined ? 108 : Number(seedValue);
  const cases = casesValue === undefined ? 100 : Number(casesValue);
  if (!Number.isInteger(seed) || !Number.isInteger(cases) || cases < 1 || cases > 500) throw new Error("Invalid seed or cases");
  return { seed, cases };
}

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const { seed, cases } = parameters(params.get("seed") ?? undefined, params.get("cases") ?? undefined);
    // GET is a pure, deterministic benchmark read. It does not append audit events.
    return NextResponse.json(runSimulation(seed, cases));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Simulation failed" }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { seed?: unknown; cases?: unknown };
    const { seed, cases } = parameters(body.seed, body.cases);
    const result = runSimulation(seed, cases);
    await saveSimulationRun(result);
    await appendAuditEvent("SIMULATION", "simulation_run", { seed, cases, metrics: result.metrics, label: result.label });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Simulation failed" }, { status: 400 });
  }
}
