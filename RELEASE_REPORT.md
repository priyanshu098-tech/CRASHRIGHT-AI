# CRASHRIGHT AI — Release Report

**Decision support. Not a diagnosis. ER team to assess on arrival.**

- Release date: 2026-12-18
- Session branch: `arena/80e96f67-crashright-ai`
- Base commit: `f23f608afc201664f5af555029ceca5803232eeb`
- Repository: `priyanshu098-tech/CRASHRIGHT-AI`
- Deployed application commit: `389950d4b096f0c75f1f19f1e61c7126e95911da`
- Production deployment: `dpl_9yQvhnFff3iSvUXvxfAJtPTMW2hG`
- Canonical live URL: **https://crashright-ai.vercel.app**

The Arena session branch is fixed. Work is committed and pushed only to this branch; `main` is not modified by the session. This report is a documentation-only follow-up to the deployed application commit; the final documentation HEAD is recorded in Git history and in the delivery message.

## Verification status

| Check | Actual result |
| --- | --- |
| `npm test` | Vitest 5.1.2: 7 test files passed; 30 tests passed; 0 failed; 0 skipped |
| `npm run typecheck` | Passed; strict TypeScript |
| Local `npm run build` | Passed; Next.js 16.5.3, optimized production build, TypeScript checking, 9/9 static pages generated, and all application/API routes emitted |
| `npm audit` | 0 vulnerabilities. The earlier Vitest 3 toolchain reported 1 moderate and 2 critical findings; upgrading the development-only test toolchain cleared them |
| Vercel production build | READY on Node.js 26.x and Next.js 16.5.3; install log reported `found 0 vulnerabilities`; deployment completed and production aliases assigned |
| Local `verify:links` | `/`, `/dispatcher`, `/audit`, `/simulation`, `/evidence`, `/api/health`, and two deterministic `/api/simulate?seed=108` reads returned HTTP 200; repeated simulation JSON was identical |
| Local deep links | `/?demo=intake`, `/dispatcher?demo=staleFlip`, `/simulation?demo=run`, and `/audit?demo=show` returned HTTP 200 with the mandatory banner |
| Latest local POST workflow | Intake 201; rank 200 with 6 ranked/2 blocked and fallback travel; confirmation 201; handoff API 200; handoff page 200; global audit chain VALID |
| Latest local stale-CT workflow | AIIMS changed to KIMS after CT expiry; AIIMS was blocked with total 35, +25 mismatch, and +10 staleness; re-verification restored AIIMS; 9-event global chain remained VALID |
| Deployed health | `https://crashright-ai.vercel.app/api/health` returned HTTP 200 JSON with `ok: true`, `version: 0.1.0-poc`, and `store: supabase` |
| Deployed deep-link intake/rank | Rendered `/dispatcher?demo=staleFlip` executed intake and ranking POSTs. Incident `CR-acbadcb6-a2ca-44f7-b460-31ad22faa6cb` is stored as `ranked`, with AIIMS recommended, `osrm` travel, 6 ranked and 2 blocked; no confirmation is claimed |
| Deployed simulation | Direct seed-108/100-case GET returned the metrics below. The rendered simulation deep link also executed POST persistence and appended audit sequence 3 |
| Deployed audit | Supabase contains genesis plus the deployed intake, simulation, and ranking events. Global verification returned `chain_valid: true`, `first_bad_seq: null`, and 4 verified events |
| Deployed confirmation/handoff/stale timer | Not executed to completion. The rendered deep-link fetch closed before its two-second expiry timer; the incident remains ranked with `confirmed_hospital_id: null`. Local confirmation/handoff/stale workflows passed, but they are not represented as deployed results |
| Supabase migration/seed | Dedicated project `lsxbilkxixqfkgrskbqy` (`ap-south-1`): `crashright_poc_schema` applied; 8 hospitals, 64 capabilities, deterministic genesis, RLS on all five tables, append-only trigger, and advanced audit identity sequence verified |
| Post-smoke dedicated data | 8 hospitals, 64 capabilities, 1 ranked synthetic incident, 1 simulation run, and 4 audit events. These synthetic smoke artifacts remain in the dedicated project |
| Banned-claim/emoji scan | No matches in the scanned application and documentation files |
| Browser visual validation | Not completed. Playwright Chromium installation failed; no product screenshot or full interactive-browser validation is claimed |

### Commit history through the deployed application

- Initial complete PoC: `898161c24bd8f71408ed6599224ed65857f4982c`
- Collision-safe persistence: `0fa985e523fcf57550a300d7fd69aa0d25c27669`
- Seed-script table alignment: `c41a3f431275d5163200ffa890ad60aa503d07cf`
- Dedicated-database seed safeguard and documentation: `110a2641de07833466f68e0e1f975b6abe4e7f3f`
- Vitest upgrade, engine alignment, and deployed application: `389950d4b096f0c75f1f19f1e61c7126e95911da`

### Resolved QA findings

The first local intake smoke request returned HTTP 400 because prefilled landmark text contained an em dash that the validator did not accept. The allowlist now accepts typographic dashes used by the interface, a regression assertion was added, and the complete workflow passed afterward. The assertion remains within the existing 30-test count.

The first Vercel build reported 3 dependency vulnerabilities. Vitest was upgraded from 3.2.7 to 5.1.2, the Node engine range was aligned to `^22.12.0 || ^24.0.0 || >=26.0.0`, all 30 tests and both local/Vercel builds passed, and the final audit reports zero findings.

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

These are synthetic heuristic surrogates, not clinical or operational effectiveness measures. The mismatch and transfer-surrogate denominator is 56 cases; 55 avoided the modelled mismatch/block. Positive travel delta means additional estimated travel. High values are model-driven and must retain the simulated label.

## Requirement-to-module map

| Requirement | Implementation |
| --- | --- |
| Three-path intake | `components/BystanderIntake.tsx`, `app/api/intake`, `app/api/sms-parse`, `lib/smsParser.ts` |
| Transparent classifier and missing evidence | `lib/classifier.ts`, `components/NeedsPanel.tsx`, `tests/classifier.test.ts` |
| Seed hospitals and capability TTL | `lib/seed.ts`, `lib/constants.ts`, `supabase/seed.sql`, `components/HospitalMatrix.tsx` |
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

- MoRTH values and citations remain blank and labelled **“UNVERIFIED — insert exact official report edition/table/page/URL before publication”**. Insert the exact official report edition, table, page, URL, and verified values.
- DPDP Act 2023/rules status remains **“UNVERIFIED — legal review required”**. Qualified legal and operational review is still required.
- Every hospital capability remains **“PoC seed data — verify with hospital”** and requires authorised verification.
- Operator medical scripts remain **NOT APPROVED — pending medical director sign-off**; Odia text is machine-drafted and requires qualified review.
- `[INSERT GOOGLE DRIVE DEMO LINK]`
- `[INSERT PITCH DECK LINK]`
- `[INSERT PARTNER EMAIL]`
- `[YOUR NAME — ROLE]` and reviewer identities after actual review.
- Production identity, authorisation, rate limits, security, retention, clinical governance, and external audit anchoring.

## Limitations, access notes, and failed checks

- **Alias-dependent access:** `https://crashright-ai.vercel.app` returned the application and API without a login during verification. The team-suffixed alias and immutable deployment URLs still returned a Vercel login page, and project metadata continued to report `ssoProtection.deploymentType: all_except_custom_domains`. Use the canonical alias for this PoC and review Deployment Protection before any operational publication; global SSO disablement is not claimed.
- **Public write boundary:** the canonical PoC alias exposes synthetic intake, ranking, simulation, expiry, and re-verification endpoints without dispatcher authentication or rate limits. It is suitable only for synthetic demonstration data, not patient information or operational dispatch.
- **Deployed POST boundary:** direct sandbox requests to Vercel failed with curl `OpenSSL SSL_connect: SSL_ERROR_SYSCALL` and Node `ECONNRESET`. Rendered deep links did execute deployed intake, ranking, and simulation POSTs, but the available fetch tool could not click confirmation controls or keep the stale timer alive. Run the remaining confirmation/handoff/stale checks from an authorised network or interactive browser before claiming them.
- **Local direct Supabase egress:** `npm run seed` with dedicated credentials failed locally with `Apply supabase/schema.sql first: TypeError: fetch failed`. The schema was present; deployed `/api/health`, `/api/hospitals`, incident persistence, and audit reads subsequently proved application-to-Supabase REST access from Vercel.
- **Target ownership correction:** before explicit confirmation, migration `crashright_prefixed_poc_schema` and its seed were applied to the connected Kavach-Sentinel project `grggqbvhzztnssrvvlhv`. The user then selected a dedicated database. Those five `public.crashright_*` tables, their dedicated function/trigger, and seed remain in Kavach-Sentinel untouched for owner review or removal; no pre-existing table or row was altered, and its credentials were not configured in Vercel. The initial isolated-schema attempt there failed with `permission denied to set parameter "pgrst.db_schemas"` and rolled back completely.
- **Dedicated database:** free Supabase project `lsxbilkxixqfkgrskbqy` in `ap-south-1` reported healthy DB/REST/Auth services. Collision-safe `public.crashright_*` names are retained for safe reuse in shared projects. RLS is enabled with no anonymous/authenticated policies; the service-role key is stored as a sensitive server-only Vercel variable. The append-only trigger is not protection against a table owner.
- **Audit concurrency:** Supabase audit append uses a PoC read-then-insert sequence. Concurrent production writers require transactional serialization, separate least-privilege roles, monitored retention, replication, and external anchoring.
- **Memory fallback:** ephemeral and capable of varying across serverless instances. Successful Supabase reads/writes are mirrored when possible, but mirroring is not a distributed consistency guarantee.
- **Travel:** deployed ranking used `osrm`; local ranking used the labelled deterministic fallback. OSRM has no service-level guarantee, and fallback travel is not measured road reality.
- **Browser validation:** Playwright installation failed because `cdn.playwright.dev` reset the TLS connection. Rendered page/API fetches supplement but do not replace interactive browser, animation, print, and responsive testing. `docs/ui-schematic.svg` is explicitly a schematic, not a product screenshot.
- **Smoke artifacts:** deployed incident `CR-acbadcb6-a2ca-44f7-b460-31ad22faa6cb` remains ranked and unconfirmed; one synthetic simulation run and four audit events remain. No deployed ER handoff was generated.
- No clinical validation, current hospital capability, legal compliance, production security, or patient-outcome benefit is claimed.

## Remaining deployed verification from an authorised network

```bash
BASE=https://crashright-ai.vercel.app
NEXT_PUBLIC_APP_URL="$BASE" npm run verify:links
curl -sS "$BASE/api/health"
curl -sS "$BASE/api/audit"
```

From that network, also submit a synthetic intake, rank it, confirm the recommended hospital, retrieve the JSON and printable handoff, then exercise CT expiry/re-verification and recheck the global audit chain. Use only synthetic observations and do not enter names, phone numbers, photos, plate numbers, or patient identifiers.
