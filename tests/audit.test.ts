import { describe, expect, it } from "vitest";
import { buildAuditEvent, canonicalJson, verifyAuditChain } from "@/lib/audit";
import { GENESIS_HASH } from "@/lib/constants";
import { appendAuditEvent, listAuditEvents, resetMemoryStore } from "@/lib/store";
import type { AuditEvent } from "@/lib/types";

describe("SHA-256 audit chain", () => {
  it("canonicalises sorted keys without spaces", () => {
    expect(canonicalJson({ b: { d: 3, c: 2 }, a: 1 })).toBe('{"a":1,"b":{"c":2,"d":3}}');
  });

  it("verifies a valid append-only chain", async () => {
    resetMemoryStore(Date.UTC(2026, 0, 1));
    await appendAuditEvent("CR-TEST", "intake_created", { mechanism: "other" }, "2026-01-01T00:01:00.000Z");
    await appendAuditEvent("CR-TEST", "routing_ranked", { ranked_count: 3 }, "2026-01-01T00:02:00.000Z");
    const events = await listAuditEvents();
    expect(events.length).toBe(3);
    expect(verifyAuditChain(events)).toEqual({ chain_valid: true, first_bad_seq: null, verified_events: 3 });
  });

  it("detects tampering and reports the first bad sequence", () => {
    const first = buildAuditEvent(1, "2026-01-01T00:00:00.000Z", "CR-TEST", "one", { value: 1 }, GENESIS_HASH);
    const second = buildAuditEvent(2, "2026-01-01T00:01:00.000Z", "CR-TEST", "two", { value: 2 }, first.hash);
    const third = buildAuditEvent(3, "2026-01-01T00:02:00.000Z", "CR-TEST", "three", { value: 3 }, second.hash);
    const tampered: AuditEvent[] = structuredClone([first, second, third]);
    tampered[1].payload.value = 99;
    expect(verifyAuditChain(tampered)).toEqual({ chain_valid: false, first_bad_seq: 2, verified_events: 1 });
  });
});
