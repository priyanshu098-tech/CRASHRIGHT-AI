# CRASHRIGHT AI — Judge Attacks and Bounded Answers

**Decision support. Not a diagnosis. ER team to assess on arrival.**

## 1. Is this a diagnosis or an automated dispatch decision?

No. It produces probable capability-need labels and a transparent ranking. A dispatcher must confirm or override the destination, and the ER team assesses the patient on arrival.

## 2. Are the hospital capability values verified?

No. Every capability field is synthetic PoC seed data and must be verified with the hospital. Public names and approximate coordinates are geographic seeds only.

## 3. Can stale capability data contribute to a poor choice?

Yes. The PoC makes staleness visible with per-field TTL rings, penalties, expired states, and missing-evidence flags. Those controls do not remove the need for direct verification.

## 4. What happens when every suitable hospital is blocked?

The system does not auto-dispatch. It exposes the blocked reasons and requires dispatcher review; an override requires a reason code and an audit event.

## 5. What happens if OSRM is unavailable?

Routing uses the documented haversine fallback at 45 km/h with a 1.35 road factor. Every result labels the travel source as fallback.

## 6. Does the SMS tab integrate with a live 108 gateway?

No. It demonstrates a synthetic numeric grammar only. No message is sent and no operational SMS protocol approval is claimed.

## 7. Is the Odia interface clinically approved?

No. Odia labels are machine-drafted interface placeholders and require qualified translation and medical review.

## 8. Does the 100-case run validate clinical performance?

No. It is a deterministic software benchmark using synthetic cases and capabilities. It is not clinical validation.

## 9. Do the simulation metrics demonstrate patient-outcome improvement?

No. They are routing surrogates computed from the same heuristic assumptions. They do not measure crashes, mortality, transfer outcomes, or clinical effectiveness.

## 10. Does the hash chain make audit records tamper-proof?

No. SHA-256 chaining provides tamper evidence for accidental or simple edits. It is not tamper-proof storage and needs access control, replication, retention, and external anchoring in production.

## 11. Is memory fallback persistent?

No. Memory fallback keeps the demo available but is ephemeral and can differ across serverless instances. Supabase is used only when server environment variables are configured and reachable.

## 12. Is the PoC production security complete?

No. Authentication, dispatcher authorisation, rate limits, RLS policies, retention, monitoring, and incident response remain production hardening tasks.

## 13. Is DPDP compliance established?

No. DPDP Act and rules status is marked UNVERIFIED — legal review required.

## 14. Can an override be abused?

The PoC records a reason code and hash-chained event, but it does not yet authenticate dispatchers or prevent misuse. Production controls are required.

## 15. Does a mass-casualty flag activate an external protocol?

No. It only highlights the intake count for dispatcher review. No external notification or protocol integration is implemented.

## 16. Do real hospital names imply endorsement?

No. Names and approximate coordinates are public geographic seeds. Capability values are synthetic and no hospital endorsement is claimed.

## 17. Why can the simulated metrics look favourable?

The comparator uses the same transparent heuristic and a synthetic hospital set. Capable alternatives and corridor geometry can produce high surrogate percentages. This is a property of the model and seed, not evidence of real-world performance.

## 18. What is the most important demonstration limitation?

The interface can look operational while the underlying capability data, identity controls, clinical governance, and legal review remain incomplete. The demonstration must preserve those labels and must not use real patient information.
