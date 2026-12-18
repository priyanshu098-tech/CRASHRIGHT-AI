import { config } from "dotenv";
import { buildAuditEvent } from "../lib/audit";
import { CAPABILITY_SEED_NOTICE, GENESIS_HASH } from "../lib/constants";
import { createSeedHospitals } from "../lib/seed";
import { getSupabaseAdmin, isSupabaseConfigured } from "../lib/supabase";
import { SERVICE_NAMES } from "../lib/types";

config({ path: ".env.local" });
config();

async function main() {
  if (!isSupabaseConfigured()) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local; memory fallback needs no seed script.");
  const client = getSupabaseAdmin();
  const schemaCheck = await client.from("crashright_hospitals").select("id", { head: true, count: "exact" });
  if (schemaCheck.error) throw new Error(`Apply supabase/schema.sql first: ${schemaCheck.error.message}`);
  const hospitals = createSeedHospitals();
  const hospitalRows = hospitals.map((hospital) => ({ id: hospital.id, name: hospital.name, lat: hospital.lat, lon: hospital.lon, segment: hospital.segment, seed_notice: hospital.seed_notice }));
  const capabilityRows = hospitals.flatMap((hospital) => SERVICE_NAMES.map((service) => ({ hospital_id: hospital.id, ...hospital.capabilities[service] })));
  const hospitalResult = await client.from("crashright_hospitals").upsert(hospitalRows, { onConflict: "id", ignoreDuplicates: true });
  if (hospitalResult.error) throw new Error(hospitalResult.error.message);
  const capabilityResult = await client.from("crashright_hospital_capabilities").upsert(capabilityRows, { onConflict: "hospital_id,service", ignoreDuplicates: true });
  if (capabilityResult.error) throw new Error(capabilityResult.error.message);

  const auditCount = await client.from("crashright_audit_events").select("seq", { head: true, count: "exact" });
  if (auditCount.error) throw new Error(auditCount.error.message);
  let genesisInserted = false;
  if ((auditCount.count ?? 0) === 0) {
    const genesis = buildAuditEvent(1, new Date().toISOString(), "SYSTEM", "system_seeded", { hospitals: hospitals.length, capability_notice: CAPABILITY_SEED_NOTICE, store: "supabase" }, GENESIS_HASH);
    const result = await client.from("crashright_audit_events").insert(genesis);
    if (result.error) throw new Error(result.error.message);
    genesisInserted = true;
  }
  console.log(JSON.stringify({ ok: true, hospitals: hospitalRows.length, capability_rows: capabilityRows.length, genesis_inserted: genesisInserted, notice: CAPABILITY_SEED_NOTICE }, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Seed failed");
  process.exitCode = 1;
});
