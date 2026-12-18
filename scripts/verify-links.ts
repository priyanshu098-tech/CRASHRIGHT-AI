import { config } from "dotenv";

config({ path: ".env.local" });
config();

const base = process.env.NEXT_PUBLIC_APP_URL;
if (!base) throw new Error("Set NEXT_PUBLIC_APP_URL to the local or deployed origin before running verify-links.");
const origin = base.replace(/\/$/, "");
const paths = ["/", "/dispatcher", "/audit", "/simulation", "/evidence", "/api/health", "/api/simulate?seed=108"];

async function main() {
  const results = [];
  for (const path of paths) {
    const response = await fetch(`${origin}${path}`, { cache: "no-store" });
    results.push({ path, status: response.status, ok: response.ok });
    if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
    if (path.startsWith("/api/simulate")) {
      const first = await response.text();
      const secondResponse = await fetch(`${origin}${path}`, { cache: "no-store" });
      const second = await secondResponse.text();
      if (first !== second) throw new Error("Deterministic simulation GET returned different JSON");
      results.push({ path: `${path} (repeat)`, status: secondResponse.status, ok: first === second });
    }
  }
  console.log(JSON.stringify({ ok: true, origin, checks: results }, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Link verification failed");
  process.exitCode = 1;
});
