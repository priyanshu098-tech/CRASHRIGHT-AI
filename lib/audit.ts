import { createHash } from "node:crypto";
import { GENESIS_HASH } from "./constants";
import type { AuditEvent, ChainVerification } from "./types";

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  const record = value as Record<string, unknown>;
  const entries = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
  return `{${entries.join(",")}}`;
}

export function auditPayloadWithMetadata(event: Pick<AuditEvent, "seq" | "ts_iso" | "incident_id" | "type" | "payload">): string {
  return canonicalJson({
    ...event.payload,
    seq: event.seq,
    ts_iso: event.ts_iso,
    incident_id: event.incident_id,
    type: event.type,
  });
}

export function computeAuditHash(prevHash: string, event: Pick<AuditEvent, "seq" | "ts_iso" | "incident_id" | "type" | "payload">): string {
  return createHash("sha256").update(prevHash + auditPayloadWithMetadata(event), "utf8").digest("hex");
}

export function buildAuditEvent(
  seq: number,
  tsIso: string,
  incidentId: string,
  type: string,
  payload: Record<string, unknown>,
  prevHash: string,
): AuditEvent {
  const unsigned = { seq, ts_iso: tsIso, incident_id: incidentId, type, payload };
  return { ...unsigned, prev_hash: prevHash, hash: computeAuditHash(prevHash, unsigned) };
}

export function verifyAuditChain(events: AuditEvent[]): ChainVerification {
  let previousHash = GENESIS_HASH;
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    const expectedSeq = index + 1;
    const expectedHash = computeAuditHash(previousHash, event);
    if (event.seq !== expectedSeq || event.prev_hash !== previousHash || event.hash !== expectedHash) {
      return { chain_valid: false, first_bad_seq: event.seq ?? expectedSeq, verified_events: index };
    }
    previousHash = event.hash;
  }
  return { chain_valid: true, first_bad_seq: null, verified_events: events.length };
}
