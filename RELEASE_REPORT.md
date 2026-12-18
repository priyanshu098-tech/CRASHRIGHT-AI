# CRASHRIGHT AI — Release Report

**Decision support. Not a diagnosis. ER team to assess on arrival.**

- Release date: 2026-12-18
- Session branch: `arena/80e96f67-crashright-ai`
- Base commit: `f23f608afc201664f5af555029ceca5803232eeb`
- Repository: `priyanshu098-tech/CRASHRIGHT-AI`

The Arena session branch is fixed. Work is committed and pushed only to this branch; `main` is not modified by the session.

## Verification status

| Check | Result |
| --- | --- |
| `npm test` | 7 test files passed; 30 tests passed; 0 failed; 0 skipped |
| `npm run typecheck` | Passed; strict TypeScript |
| `npm run build` | Passed; Next.js 16.5.3, optimized production build, all routes generated |
| `npm audit` | 0 vulnerabilities after upgrading the development-only Vitest toolchain from 3.2.7 to 5.1.2; the prior run reported 1 moderate and 2 critical findings |
| Local `verify:links` | `/`, `/dispatcher`, `/audit`, `/simulation`, `/evidence`, `/api/health`, and two deterministic `/api/simulate?seed=108` reads returned HTTP 200 |
| Local intake workflow | Intake 201; rank 200; confirm 201; handoff page 200; global audit chain VALID |
| Local stale-CT workflow | AIIMS recommendation changed to KIMS after CT expiry; AIIMS showed expired CT, +25 mismatch, +10 staleness, total 35; re-verification restored AIIMS; audit remained VALID |
| Banned-claim scan | No matches for the prohibited claim phrases or unvalidated scoring claims |
| Commit hash | [UPDATE AFTER COMMIT] |
| Live Vercel URL | [PENDING DEPLOYMENT] |
| Deployed smoke tests | [PENDING DEPLOYMENT] |
| Supabase migration/seed | `crashright_prefixed_poc_schema` applied; 8 hospitals, 64 capabilities, 1 genesis; RLS enabled on all five tables; append-only trigger present; original public table columns unchanged |

### Resolved QA finding

The first live intake smoke request returned HTTP 400 because prefilled landmark text contained an em dash that the validator did not accept. The allowlist now accepts typographic dashes used by the interface, a regression assertion was added, and the complete intake-to-handoff workflow passed afterward. Final test count remains 30 because the assertion was added to an existing test.

## Deterministic simulated benchmark

**SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION**

```json
{
  "seed": 108,
  "cases": 100,
  "metrics": {
    "mismatch_avoided_pct": 98.21,
    "avg_travel_delta_min": 12.82,
    "golden_hour_violation_pct": 0,
    "simulated_transfer_risk_exposure_reduction_pct": 98.21
  },
  "counts": {
    "cases": 100,
    "nearest_high_critical_gap_cases": 56,
    "mismatch_avoided_cases": 55,
    "ranked_golden_hour_violations": 0,
    "transfer_risk_exposure_avoided_cases": 55,
    "no_recommendation_cases": 0
  }
}
```

These are synthetic heuristic surrogates, not clinical or operational effectiveness measures. High values are model-driven and must retain the simulated label.

## Requirement-to-module map

| Requirement | Implementation |
| --- | --- |
| Three-path intake | `components/BystanderIntake.tsx`, `app/api/intake`, `app/api/sms-parse`, `lib/smsParser.ts` |
| Transparent classifier and missing evidence | `lib/classifier.ts`, `components/NeedsPanel.tsx`, `tests/classifier.test.ts` |
| Exact seed hospitals and capability TTL | `lib/seed.ts`, `lib/constants.ts`, `supabase/seed.sql`, `components/HospitalMatrix.tsx` |
| TTL rings and live expiry/re-verification | `lib/ttl.ts`, `components/TtlRing.tsx`, `app/api/demo/*`, `components/RankingPanel.tsx` |
| Travel, mismatch, staleness, blocks, unstable fallback | `lib/routing.ts`, `lib/osrm.ts`, `app/api/route/rank`, `components/ScoreBreakdown.tsx`, `components/HospitalCard.tsx` |
| Animated NH-16 schematic | `components/CorridorMap.tsx` |
| Dispatcher confirmation and reason-coded override | `app/api/incidents/[id]/confirm`, `components/HospitalCard.tsx`, `components/RankingPanel.tsx` |
| Printable handoff and JSON | `components/ErHandoffCard.tsx`, `app/handoff/*`, `app/api/handoff/[id]` |
| SHA-256 append-only audit and tamper tests | `lib/audit.ts`, `lib/store.ts`, `components/AuditChainViewer.tsx`, `tests/audit.test.ts`, `supabase/schema.sql` |
| Deterministic 100-case benchmark | `lib/simulation.ts`, `components/SimulationPanel.tsx`, `app/api/simulate`, `tests/simulation.test.ts` |
| Evidence, safety, and judge attacks | `app/evidence`, `app/api/evidence`, `lib/constants.ts`, `docs/*` |
| Supabase and deterministic memory fallback | `lib/supabase.ts`, `lib/store.ts`, `supabase/schema.sql`, `scripts/seed.ts` |
| Deep-link demonstrations | `app/page.tsx`, `app/dispatcher/page.tsx`, `components/SimulationPanel.tsx`, `components/AuditChainViewer.tsx` |
| Institutional documentation | Eight-section `README.md`, `docs/`, `RELEASE_REPORT.md`, `LICENSE` |

## External placeholders still required

- Exact MoRTH report edition, table, page, URL, and verified values.
- Qualified DPDP Act/rules and operational legal review.
- Authorised verification of every synthetic hospital capability field.
- Medical director approval for operator scripts and qualified Odia translation review.
- `[INSERT GOOGLE DRIVE DEMO LINK]`
- `[INSERT PITCH DECK LINK]`
- `[INSERT PARTNER EMAIL]`
- `[YOUR NAME — ROLE]` and reviewer identities after actual review.
- Production identity, authorisation, security, retention, clinical governance, and audit anchoring.

## Limitations and failed optional checks

- Target ownership correction: before explicit confirmation, migration `crashright_prefixed_poc_schema` and its seed were applied to the connected Kavach-Sentinel project `grggqbvhzztnssrvvlhv`. The user then selected a dedicated database. Those five `public.crashright_*` tables, their dedicated function/trigger, and seed remain in Kavach-Sentinel untouched for owner review or removal; no pre-existing table or row was altered, and its credentials were not configured in Vercel. The initial isolated-schema attempt there failed with `permission denied to set parameter "pgrst.db_schemas"` and rolled back completely.
- The recorded release instead uses dedicated free Supabase project `lsxbilkxixqfkgrskbqy` in `ap-south-1`. Its database and REST services reported healthy; migration `crashright_poc_schema` and the 8-hospital/64-capability seed were verified. RLS is enabled and no anonymous/authenticated policies are created; the trigger is not protection against a table owner. Deployed application-to-REST verification is recorded separately after deployment.
- Playwright browser installation failed because `cdn.playwright.dev` reset the TLS connection. No product screenshot is claimed; `docs/ui-schematic.svg` is explicitly labelled as a schematic. Deep links received HTTP 200 in local smoke checks, and their underlying API workflow was exercised directly, but automated browser animation capture remains untested.
- Memory fallback is ephemeral and can vary across serverless instances.
- Supabase audit append uses a PoC read-then-insert sequence. Concurrent production writers require transactional serialization.
- OSRM is attempted server-side with cache and timeout; blocked or failed requests use the labelled deterministic fallback.
- No clinical validation, current hospital capability, legal compliance, production security, or patient-outcome benefit is claimed.
