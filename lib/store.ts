import { buildAuditEvent } from "./audit";
import { CAPABILITY_SEED_NOTICE, GENESIS_HASH } from "./constants";
import { createSeedHospitals } from "./seed";
import { getSupabaseAdmin, isSupabaseConfigured } from "./supabase";
import { SERVICE_NAMES } from "./types";
import type {
  AuditEvent,
  Hospital,
  HospitalCapability,
  Incident,
  Service,
  SimulationResult,
} from "./types";

interface SimulationRunRow {
  id: number;
  seed: number;
  cases: number;
  result: SimulationResult;
  created_at: string;
}

interface MemoryState {
  hospitals: Hospital[];
  incidents: Map<string, Incident>;
  audit: AuditEvent[];
  simulationRuns: SimulationRunRow[];
}

interface HospitalRow {
  id: string;
  name: string;
  lat: number;
  lon: number;
  segment: Hospital["segment"];
  seed_notice: string;
}

interface CapabilityRow {
  hospital_id: string;
  service: Service;
  status: HospitalCapability["status"];
  verifier: string;
  verified_at: string | null;
  ttl_minutes: number;
}

interface IncidentRow {
  incident_id: string;
  created_at: string;
  input: Incident["input"];
  source: Incident["source"];
  needs: Incident["needs"];
  missing_evidence: string[];
  mass_casualty: boolean;
  status: Incident["status"];
  latest_ranking: Incident["latest_ranking"] | null;
  confirmed_hospital_id: string | null;
  override_reason: string | null;
  handoff: Incident["handoff"] | null;
}

interface AuditRow {
  seq: number;
  ts_iso: string;
  incident_id: string;
  type: string;
  payload: Record<string, unknown>;
  prev_hash: string;
  hash: string;
}

const globalStore = globalThis as unknown as {
  __crashrightMemory?: MemoryState;
  __crashrightDegraded?: boolean;
  __crashrightForceMemory?: boolean;
  __crashrightSeedPromise?: Promise<void>;
};

const clone = <T,>(value: T): T => structuredClone(value);

function genesisEvent(now: number, store: "memory" | "supabase"): AuditEvent {
  return buildAuditEvent(1, new Date(now).toISOString(), "SYSTEM", "system_seeded", {
    hospitals: 8,
    capability_notice: CAPABILITY_SEED_NOTICE,
    store,
  }, GENESIS_HASH);
}

function memoryState(): MemoryState {
  if (!globalStore.__crashrightMemory) {
    const now = Date.now();
    globalStore.__crashrightMemory = {
      hospitals: createSeedHospitals(now),
      incidents: new Map(),
      audit: [genesisEvent(now, "memory")],
      simulationRuns: [],
    };
  }
  return globalStore.__crashrightMemory;
}

export function resetMemoryStore(now = Date.now()): void {
  globalStore.__crashrightMemory = {
    hospitals: createSeedHospitals(now),
    incidents: new Map(),
    audit: [genesisEvent(now, "memory")],
    simulationRuns: [],
  };
  globalStore.__crashrightForceMemory = true;
  globalStore.__crashrightDegraded = false;
  globalStore.__crashrightSeedPromise = undefined;
}

function useSupabase(): boolean {
  return isSupabaseConfigured() && !globalStore.__crashrightForceMemory && !globalStore.__crashrightDegraded;
}

function capabilityRows(hospitals: Hospital[]): CapabilityRow[] {
  return hospitals.flatMap((hospital) => SERVICE_NAMES.map((service) => ({
    hospital_id: hospital.id,
    ...hospital.capabilities[service],
  })));
}

async function ensureSupabaseSeed(): Promise<void> {
  if (!globalStore.__crashrightSeedPromise) {
    globalStore.__crashrightSeedPromise = (async () => {
      const client = getSupabaseAdmin();
      const hospitalCount = await client.from("crashright_hospitals").select("id", { count: "exact", head: true });
      if (hospitalCount.error) throw new Error(hospitalCount.error.message);
      if ((hospitalCount.count ?? 0) === 0) {
        const hospitals = createSeedHospitals();
        const hospitalInsert = await client.from("crashright_hospitals").insert(hospitals.map((hospital) => ({
          id: hospital.id,
          name: hospital.name,
          lat: hospital.lat,
          lon: hospital.lon,
          segment: hospital.segment,
          seed_notice: hospital.seed_notice,
        })));
        if (hospitalInsert.error) throw new Error(hospitalInsert.error.message);
        const capabilityInsert = await client.from("crashright_hospital_capabilities").insert(capabilityRows(hospitals));
        if (capabilityInsert.error) throw new Error(capabilityInsert.error.message);
      }
      const auditCount = await client.from("crashright_audit_events").select("seq", { count: "exact", head: true });
      if (auditCount.error) throw new Error(auditCount.error.message);
      if ((auditCount.count ?? 0) === 0) {
        const genesis = genesisEvent(Date.now(), "supabase");
        const auditInsert = await client.from("crashright_audit_events").insert(genesis);
        if (auditInsert.error) throw new Error(auditInsert.error.message);
      }
    })().catch((error: unknown) => {
      globalStore.__crashrightSeedPromise = undefined;
      throw error;
    });
  }
  return globalStore.__crashrightSeedPromise;
}

async function withStore<T>(operation: () => Promise<T>, fallback: () => T | Promise<T>): Promise<T> {
  if (!useSupabase()) return fallback();
  try {
    await ensureSupabaseSeed();
    return await operation();
  } catch (error) {
    globalStore.__crashrightDegraded = true;
    const message = error instanceof Error ? error.message : "Unknown Supabase error";
    console.warn(`CRASHRIGHT persistence degraded to memory: ${message}`);
    return fallback();
  }
}

function toIncidentRow(incident: Incident): IncidentRow {
  return {
    incident_id: incident.incident_id,
    created_at: incident.created_at,
    input: incident.input,
    source: incident.source,
    needs: incident.needs,
    missing_evidence: incident.missing_evidence,
    mass_casualty: incident.mass_casualty,
    status: incident.status,
    latest_ranking: incident.latest_ranking ?? null,
    confirmed_hospital_id: incident.confirmed_hospital_id ?? null,
    override_reason: incident.override_reason ?? null,
    handoff: incident.handoff ?? null,
  };
}

function fromIncidentRow(row: IncidentRow): Incident {
  return {
    incident_id: row.incident_id,
    created_at: row.created_at,
    input: row.input,
    source: row.source,
    needs: row.needs,
    missing_evidence: row.missing_evidence,
    mass_casualty: row.mass_casualty,
    status: row.status,
    latest_ranking: row.latest_ranking ?? undefined,
    confirmed_hospital_id: row.confirmed_hospital_id ?? undefined,
    override_reason: row.override_reason ?? undefined,
    handoff: row.handoff ?? undefined,
  };
}

export async function listHospitals(): Promise<Hospital[]> {
  return withStore(async () => {
    const client = getSupabaseAdmin();
    const hospitalResult = await client.from("crashright_hospitals").select("id,name,lat,lon,segment,seed_notice");
    if (hospitalResult.error) throw new Error(hospitalResult.error.message);
    const capabilityResult = await client.from("crashright_hospital_capabilities").select("hospital_id,service,status,verifier,verified_at,ttl_minutes");
    if (capabilityResult.error) throw new Error(capabilityResult.error.message);
    const rows = (hospitalResult.data ?? []) as HospitalRow[];
    const caps = (capabilityResult.data ?? []) as CapabilityRow[];
    const order = createSeedHospitals(0).map((hospital) => hospital.id);
    const hospitals = rows.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).map((row) => {
      const capabilities = {} as Hospital["capabilities"];
      for (const service of SERVICE_NAMES) {
        const capability = caps.find((item) => item.hospital_id === row.id && item.service === service);
        if (capability) {
          capabilities[service] = {
            service,
            status: capability.status,
            verifier: capability.verifier,
            verified_at: capability.verified_at,
            ttl_minutes: capability.ttl_minutes,
          };
        }
      }
      return {
        id: row.id,
        name: row.name,
        lat: row.lat,
        lon: row.lon,
        segment: row.segment,
        seed_notice: row.seed_notice,
        capabilities,
      };
    });
    memoryState().hospitals = clone(hospitals);
    return hospitals;
  }, () => clone(memoryState().hospitals));
}

export async function insertIncident(incident: Incident): Promise<void> {
  return withStore(async () => {
    const result = await getSupabaseAdmin().from("crashright_incidents").insert(toIncidentRow(incident));
    if (result.error) throw new Error(result.error.message);
    memoryState().incidents.set(incident.incident_id, clone(incident));
  }, () => {
    memoryState().incidents.set(incident.incident_id, clone(incident));
  });
}

export async function updateIncident(incident: Incident): Promise<void> {
  return withStore(async () => {
    const result = await getSupabaseAdmin().from("crashright_incidents").upsert(toIncidentRow(incident));
    if (result.error) throw new Error(result.error.message);
    memoryState().incidents.set(incident.incident_id, clone(incident));
  }, () => {
    memoryState().incidents.set(incident.incident_id, clone(incident));
  });
}

export async function getIncident(incidentId: string): Promise<Incident | null> {
  return withStore(async () => {
    const result = await getSupabaseAdmin().from("crashright_incidents").select("*").eq("incident_id", incidentId).maybeSingle();
    if (result.error) throw new Error(result.error.message);
    const incident = result.data ? fromIncidentRow(result.data as IncidentRow) : null;
    if (incident) memoryState().incidents.set(incident.incident_id, clone(incident));
    return incident;
  }, () => {
    const incident = memoryState().incidents.get(incidentId);
    return incident ? clone(incident) : null;
  });
}

export async function updateCapability(hospitalId: string, capability: HospitalCapability): Promise<void> {
  return withStore(async () => {
    const result = await getSupabaseAdmin().from("crashright_hospital_capabilities").upsert({
      hospital_id: hospitalId,
      service: capability.service,
      status: capability.status,
      verifier: capability.verifier,
      verified_at: capability.verified_at,
      ttl_minutes: capability.ttl_minutes,
    });
    if (result.error) throw new Error(result.error.message);
    const mirrored = memoryState().hospitals.find((item) => item.id === hospitalId);
    if (mirrored) mirrored.capabilities[capability.service] = clone(capability);
  }, () => {
    const hospital = memoryState().hospitals.find((item) => item.id === hospitalId);
    if (!hospital) throw new Error("Hospital not found");
    hospital.capabilities[capability.service] = clone(capability);
  });
}

export async function appendAuditEvent(
  incidentId: string,
  type: string,
  payload: Record<string, unknown>,
  tsIso = new Date().toISOString(),
): Promise<AuditEvent> {
  return withStore(async () => {
    const client = getSupabaseAdmin();
    const latestResult = await client.from("crashright_audit_events").select("*").order("seq", { ascending: false }).limit(1).maybeSingle();
    if (latestResult.error) throw new Error(latestResult.error.message);
    const latest = latestResult.data as AuditRow | null;
    const event = buildAuditEvent(
      latest ? Number(latest.seq) + 1 : 1,
      tsIso,
      incidentId,
      type,
      payload,
      latest ? latest.hash : GENESIS_HASH,
    );
    const insertResult = await client.from("crashright_audit_events").insert(event);
    if (insertResult.error) throw new Error(insertResult.error.message);
    // Mirror the committed chain when possible so a later outage can continue
    // from the same incident and hash state in memory.
    const mirror = await client.from("crashright_audit_events").select("*").order("seq", { ascending: true });
    if (!mirror.error) memoryState().audit = ((mirror.data ?? []) as AuditRow[]).map((row) => ({ ...row, seq: Number(row.seq) }));
    return event;
  }, () => {
    const state = memoryState();
    const latest = state.audit[state.audit.length - 1];
    const event = buildAuditEvent(
      latest ? latest.seq + 1 : 1,
      tsIso,
      incidentId,
      type,
      payload,
      latest?.hash ?? GENESIS_HASH,
    );
    state.audit.push(event);
    return clone(event);
  });
}

export async function listAuditEvents(): Promise<AuditEvent[]> {
  return withStore(async () => {
    const result = await getSupabaseAdmin().from("crashright_audit_events").select("*").order("seq", { ascending: true });
    if (result.error) throw new Error(result.error.message);
    const events = ((result.data ?? []) as AuditRow[]).map((row) => ({ ...row, seq: Number(row.seq) }));
    memoryState().audit = clone(events);
    return events;
  }, () => clone(memoryState().audit));
}

export async function getHandoff(incidentId: string): Promise<Incident["handoff"] | null> {
  const incident = await getIncident(incidentId);
  return incident?.handoff ?? null;
}

export async function saveSimulationRun(result: SimulationResult): Promise<number | null> {
  return withStore(async () => {
    const insert = await getSupabaseAdmin().from("crashright_simulation_runs").insert({ seed: result.seed, cases: result.cases, result }).select("id").single();
    if (insert.error) throw new Error(insert.error.message);
    return Number(insert.data.id);
  }, () => {
    const state = memoryState();
    const id = state.simulationRuns.length + 1;
    state.simulationRuns.push({ id, seed: result.seed, cases: result.cases, result: clone(result), created_at: new Date().toISOString() });
    return id;
  });
}

export async function getStoreKind(checkStore = true): Promise<"supabase" | "memory"> {
  if (checkStore) await listHospitals();
  return useSupabase() ? "supabase" : "memory";
}
