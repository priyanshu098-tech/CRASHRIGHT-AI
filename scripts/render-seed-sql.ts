import { writeFileSync } from "node:fs";
import { buildAuditEvent } from "../lib/audit";
import { CAPABILITY_SEED_NOTICE, GENESIS_HASH } from "../lib/constants";
import { createSeedHospitals } from "../lib/seed";

const now = Date.UTC(2026, 0, 1);
const hospitals = createSeedHospitals(now);
const quote = (value: unknown) => `'${String(value).replaceAll("'", "''")}'`;

const hospitalValues = hospitals.map((hospital) => `(${[
  quote(hospital.id), quote(hospital.name), hospital.lat, hospital.lon, quote(hospital.segment), quote(hospital.seed_notice),
].join(", ")})`);

const capabilities = hospitals.flatMap((hospital) => Object.values(hospital.capabilities).map((capability) => ({ hospital, capability })));
const capabilityValues = capabilities.map(({ hospital, capability }) => {
  const ageSeconds = capability.verified_at ? (now - Date.parse(capability.verified_at)) / 1000 : null;
  if (ageSeconds !== null && !Number.isInteger(ageSeconds)) throw new Error(`Non-integer seed age for ${hospital.id}/${capability.service}`);
  const verified = ageSeconds === null ? "null" : `now() - interval '${ageSeconds} seconds'`;
  return `(${quote(hospital.id)}, ${quote(capability.service)}, ${quote(capability.status)}, ${quote(capability.verifier)}, ${verified}, ${capability.ttl_minutes})`;
});

const genesis = buildAuditEvent(1, "2026-01-01T00:00:00.000Z", "SYSTEM", "system_seeded", {
  hospitals: 8,
  capability_notice: CAPABILITY_SEED_NOTICE,
  store: "supabase",
}, GENESIS_HASH);

const sql = `-- CRASHRIGHT AI deterministic synthetic PoC seed
-- Run supabase/schema.sql first. Existing rows are preserved.
-- Capability fields: PoC seed data — verify with hospital.

insert into public.crashright_hospitals (id,name,lat,lon,segment,seed_notice) values
${hospitalValues.join(",\n")}
on conflict (id) do nothing;

insert into public.crashright_hospital_capabilities (hospital_id,service,status,verifier,verified_at,ttl_minutes) values
${capabilityValues.join(",\n")}
on conflict (hospital_id,service) do nothing;

-- Insert a deterministic genesis only when the audit table is completely empty.
insert into public.crashright_audit_events (seq,ts_iso,incident_id,type,payload,prev_hash,hash)
select ${genesis.seq}, ${quote(genesis.ts_iso)}, ${quote(genesis.incident_id)}, ${quote(genesis.type)}, ${quote(JSON.stringify(genesis.payload))}::jsonb, ${quote(genesis.prev_hash)}, ${quote(genesis.hash)}
where not exists (select 1 from public.crashright_audit_events)
on conflict do nothing;

-- Explicit genesis sequence values do not advance an identity sequence.
select setval('public.crashright_audit_events_seq_seq', (select coalesce(max(seq), 1) from public.crashright_audit_events), true);
`;

writeFileSync(new URL("../supabase/seed.sql", import.meta.url), sql);
console.log(JSON.stringify({ hospitals: hospitals.length, capabilities: capabilities.length, genesis_hash: genesis.hash, bytes: sql.length }));
