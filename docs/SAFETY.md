# CRASHRIGHT AI — Safety and Operational Boundaries

## Mandatory notice

**Decision support. Not a diagnosis. ER team to assess on arrival.**

CRASHRIGHT AI is a Proof of Concept for dispatcher decision support on the NH-16 Bhubaneswar–Cuttack–Khordha–Tangi corridor. It is not a diagnosis, a dispatch replacement, or a clinically validated intervention. A responsible dispatcher must confirm a destination or record an override reason code. The receiving ER team assesses the patient on arrival.

## Data minimisation

- Use a random incident ID only.
- Do not enter patient names, phone numbers, photos, plate numbers, or other direct identifiers.
- The intake schema has no patient identity fields. Unknown top-level identity fields are discarded by normalization.
- Landmark input is constrained to corridor-style text and rejects common contact/plate patterns. Users must still avoid personal information.
- Precise origin coordinates and landmark text are excluded from audit payloads.
- Hospital names are public geographic seeds, not patient or staff identity data.
- Verifier values are lowercase role codes, not personal names.

## Synthetic evidence

Every hospital capability value is **PoC seed data — verify with hospital**. Names and approximate coordinates do not establish current capability, capacity, readiness, or endorsement. TTL rings describe record age, not actual service availability.

MoRTH burden statistics are not inserted. Every such row remains **UNVERIFIED — insert exact official report edition/table/page/URL before publication**. DPDP Act 2023 and applicable rules status is **UNVERIFIED — legal review required**.

The 100-case output is **SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION**. Its metrics are heuristic surrogates. They do not measure clinical outcomes or real-world effectiveness.

## Human factors

- Unknown observations remain unknown; the classifier does not silently impute them.
- Probable needs always require dispatcher or medical-officer confirmation.
- Blocked hospitals are separated and require an override reason code.
- Golden Hour is a 60-minute modelling assumption for flags, not a guarantee or automatic disqualification.
- Unstable fallback prefers fresh TraumaBay and BloodBank capability but cannot establish actual stabilisation readiness.
- Operator scripts are not approved and require medical director sign-off.
- Odia labels are machine-drafted and require qualified translation and medical review.
- The confirmation button is a PoC attestation, not authenticated dispatcher identity.

## Failure behaviour

| Failure | PoC behaviour | Required human response |
| --- | --- | --- |
| OSRM timeout or invalid response | Deterministic haversine fallback; source labelled `fallback` | Treat travel as an estimate and verify road conditions |
| Supabase unavailable or unconfigured | Seeded global memory fallback; health reports `memory` | Do not assume persistence or cross-instance consistency |
| Capability timestamp missing | Effective status unknown; verification flag and staleness penalty | Verify directly with the receiving hospital |
| Capability TTL expired | Treated as unavailable for relevant needs; expired flag | Re-verify before relying on the field |
| No non-blocked alternative | No automatic destination; blocked reasons remain visible | Escalate under local dispatcher protocol |
| No stabilisation-capable non-blocked option | Escalation flag on the leading option | Dispatcher and medical review required |
| Override without reason | Server rejects confirmation | Select an approved PoC reason code |
| Audit hash mismatch | Viewer reports TAMPERED and first bad sequence | Preserve evidence and investigate under incident response |

## Production gate

Operational use requires, at minimum: authenticated dispatcher identity and authorisation; least-privilege Supabase policies; rate limits; validated hospital verification workflows; clinical governance; approved scripts and translations; retention and deletion policy; legal review; security testing; monitoring; incident response; backup and restore exercises; and external audit anchoring.

Hash chaining provides tamper evidence, not tamper-proof storage. Memory fallback is ephemeral. No production readiness or legal compliance conclusion is made by this PoC.
