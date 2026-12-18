# CRASHRIGHT AI — Evidence Ledger

**Decision support. Not a diagnosis. ER team to assess on arrival.**

This ledger separates software demonstration evidence from assumptions, unverified public statistics, legal questions, and clinical evidence. The live Evidence page reads the same controlled constants.

## Parameter register

| Parameter | PoC value | Status | Boundary |
| --- | --- | --- | --- |
| Golden Hour threshold | 60 min | ASSUMPTION | Flag only; not a clinical promise or automatic disqualification |
| Fallback road factor | 1.35 × haversine | ASSUMPTION | Deterministic approximation, not a measured road network |
| Fallback speed | 45 km/h | ASSUMPTION | Used only when OSRM is unavailable |
| HIGH mismatch | 18 min | ASSUMPTION | Heuristic weight |
| Critical HIGH mismatch | 25 min | ASSUMPTION | Replaces 18; not additive |
| MEDIUM / LOW mismatch | 9 / 4 min | ASSUMPTION | Heuristic weights |
| Mismatch cap | 50 min | ASSUMPTION | Bounds the heuristic |
| Expired relevant field | +10 min | ASSUMPTION | Per need-field; total staleness cap 30 |
| Age ratio 0.5–1 | +3 × ratio min | ASSUMPTION | Per relevant field; total staleness cap 30 |
| Missing verified_at | +10 min and unknown | ASSUMPTION | Must verify |
| Simulation | mulberry32 seed 108, 100 cases | SIMULATED | SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION |

### Capability TTL register

| Field | TTL minutes | Status |
| --- | ---: | --- |
| ICU | 30 | ASSUMPTION — validate operationally |
| CT | 240 | ASSUMPTION — validate operationally |
| Neurosurgery | 1440 | ASSUMPTION — validate operationally |
| Burns | 1440 | ASSUMPTION — validate operationally |
| BloodBank | 720 | ASSUMPTION — validate operationally |
| Orthopaedics | 1440 | ASSUMPTION — validate operationally |
| Paediatric | 1440 | ASSUMPTION — validate operationally |
| TraumaBay | 720 | ASSUMPTION — validate operationally |

## MoRTH burden statistics — publication blocker

**UNVERIFIED — insert exact official report edition/table/page/URL before publication**

| Topic | Value | Official report edition | Table | Page | URL | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Odisha road-crash burden | [blank] | [blank] | [blank] | [blank] | [blank] | UNVERIFIED — insert exact official report edition/table/page/URL before publication |
| NH-16 corridor crash burden | [blank] | [blank] | [blank] | [blank] | [blank] | UNVERIFIED — insert exact official report edition/table/page/URL before publication |
| National road-crash burden | [blank] | [blank] | [blank] | [blank] | [blank] | UNVERIFIED — insert exact official report edition/table/page/URL before publication |

No burden number is fabricated or implied. Insert only values checked against the exact official source and retain the citation beside the value.

## Legal status

**DPDP Act 2023 and applicable rules: UNVERIFIED — legal review required.**

No compliance conclusion is made. Qualified reviewers must assess consent, notice, purpose limitation, data minimisation, retention, security, processor relationships, breach response, and any applicable rules before operational use.

## Novelty and comparator search

No structured novelty or comparator review has been completed for this PoC. No first-in-category or uniqueness claim is made. Absence of a reviewed comparator is not evidence that no comparator exists.

| Comparator area | Status | Source | Required work |
| --- | --- | --- | --- |
| 108 dispatch operating procedures | UNVERIFIED | [blank] | Obtain authorised operational documentation |
| Hospital capability directories | UNVERIFIED | [blank] | Use current authoritative sources and direct verification |
| Trauma routing decision-support research | UNVERIFIED | [blank] | Complete and document a literature review |

## Simulation evidence boundary

The deterministic run evaluates two software policies against synthetic cases and synthetic capability states. Metric denominators and case rows are published with the output. The transfer-risk measure is a simulated surrogate based on capability_block, not a measured transfer or patient outcome. High percentages can be produced by the synthetic alternative set and must not be used as effectiveness claims.

## Evidence required before operational use

1. Authorised current hospital capability verification with accountable verifier roles and timestamps.
2. Clinically governed review of classifier rules, weights, TTL values, unstable fallback, and escalation behaviour.
3. Exact official citations for every public burden statistic.
4. Qualified legal, privacy, security, and DPDP review.
5. Approved dispatcher scripts and qualified Odia translation.
6. Authenticated identity, authorisation, retention, monitoring, audit anchoring, and incident-response controls.
7. Appropriate clinical evaluation before any effectiveness statement.
