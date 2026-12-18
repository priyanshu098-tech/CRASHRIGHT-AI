# CRASHRIGHT AI

**Decision support. Not a diagnosis. ER team to assess on arrival.**

CRASHRIGHT AI is a 108 dispatcher decision-support Proof of Concept for the NH-16 Bhubaneswar–Cuttack–Khordha–Tangi corridor in Odisha. It combines a three-path bystander intake, transparent probable capability-need labels, travel and capability-aware hospital ranking, human confirmation or reason-coded override, a printable ER handoff, and an append-only SHA-256 audit chain.

This repository does not establish clinical validation, production readiness, legal compliance, current hospital capability, or patient-outcome benefit.

## 1. Theme and problem

A receiving decision can depend on more than geographic proximity. A dispatcher may need to consider probable capability needs, the freshness of each capability record, missing bystander evidence, road travel estimates, and the need for stabilisation capability. Those inputs are often incomplete and can change while a decision is being reviewed.

The PoC explores a legible workflow for that problem:

- Preserve unknown observations instead of silently completing them.
- Separate road travel from heuristic capability and staleness penalties.
- Show why a hospital is ranked, flagged, or blocked.
- Require a human destination decision and record the reason for an override.
- Give the receiving ER team a pre-arrival summary without patient identity fields.
- Make every software action inspectable through a hash-chained event log.

No MoRTH burden value is asserted in this repository. Public-statistic rows remain **UNVERIFIED — insert exact official report edition/table/page/URL before publication**. See `docs/EVIDENCE_LEDGER.md`.

## 2. Solution overview

### Intended users

| User | PoC workflow |
| --- | --- |
| Bystander | Web 3-Tap or synthetic SMS numeric intake without identity fields |
| 108 operator | Operator-assisted taps with an explicitly unapproved call-script placeholder |
| Dispatcher | Review probable needs, missing evidence, hospital scores, TTL states, blocks, and overrides |
| Receiving ER team | Read a printable pre-arrival handoff and assess on arrival |
| Reviewer or judge | Inspect rules, assumptions, source code, tests, simulated cases, audit hashes, and adversarial answers |

### Principal screens

- `/` — animated Command Center and pipeline overview.
- `/dispatcher` — intake, needs, corridor map, ranking, confirmation, and capability matrix.
- `/handoff` — latest confirmed handoff, or an empty state when none exists.
- `/handoff/[incidentId]` — printable ER handoff and JSON download.
- `/audit` — global SHA-256 chain verification with optional incident filter.
- `/simulation` — deterministic 100-case synthetic benchmark and case table.
- `/evidence` — assumptions, publication blockers, safety panel, and judge attacks.

The interface is a dark, responsive command center built with Next.js App Router, strict TypeScript, Tailwind CSS, framer-motion, lucide-react, and custom SVG visualisations. Reduced-motion preferences and print styles are included.

## 3. How it works

### Architecture and pipeline

```text
Web 3-Tap / synthetic SMS / operator intake
                  |
                  v
       Input normalization + random incident ID
                  |
                  v
       Deterministic rule-table classifier
                  |
                  v
 OSRM server-side travel estimate or labelled fallback
                  |
                  v
 Capability mismatch + per-field TTL staleness + unstable rule
                  |
                  v
 Dispatcher confirmation OR reason-coded override
                  |
                  v
 Printable ER handoff + append-only SHA-256 audit events
                  |
                  +---- Supabase when configured and reachable
                  +---- deterministic global memory fallback otherwise
```

All server logic is in `app/api/*` route handlers. Client components are used for intake, animation, countdowns, printing, and interactive review. The service-role Supabase key is read only in server modules and scripts; it is never exposed through a `NEXT_PUBLIC_` variable.

### Classifier summary

The output wording is always **Probable capability need — to be confirmed by dispatcher / medical officer.** The classifier is a readable rule table, not a diagnostic model.

| Rule | Deterministic output |
| --- | --- |
| High-energy mechanism with responding no or trapped yes | Neurosurgery HIGH and CT HIGH |
| Heavy bleeding | BloodBank HIGH and TraumaBay HIGH |
| Fire | Burns HIGH, ICU HIGH, and BloodBank HIGH |
| Two-wheeler | Orthopaedics HIGH and TraumaBay HIGH; responding no adds Neurosurgery and CT HIGH |
| Car/jeep or bus/truck | CT, Orthopaedics, TraumaBay HIGH; trapped or responding no adds Neurosurgery and ICU HIGH |
| Pedestrian hit | CT, Orthopaedics, BloodBank, TraumaBay HIGH; responding no adds Neurosurgery and ICU HIGH |
| Child / older age band | Paediatric HIGH / ICU and Orthopaedics MEDIUM |
| Injured count 3+ | BloodBank, TraumaBay, ICU HIGH and `mass_casualty=true` |
| Unknown critical evidence | Explicit missing-evidence entries; uncertainty-only needs are MEDIUM; independent known HIGH rules are not silently lowered |

The complete R01–R09 table is rendered in the cockpit and implemented in `lib/classifier.ts`.

### Routing formula

```text
total_cost = travel_min + min(mismatch_penalty, 50) + min(staleness_penalty, 30)
```

- HIGH need not available: +18 minutes.
- HIGH need in `{CT, Neurosurgery, Burns, ICU, TraumaBay}` not available: +25 minutes, replacing rather than adding to +18, with `capability_block=true`.
- HIGH unknown: the specific +18 unknown penalty and `capability unknown (must verify)` flag; critical unknown remains blocked for safety review.
- MEDIUM / LOW not available: +9 / +4 minutes.
- Expired fields are treated as unavailable for relevant needs.
- A capability-blocked hospital is placed in the blocked list when a non-blocked alternative exists within the Golden Hour assumption.
- Tie-break: lower total cost, lower travel, fewer missing HIGH fields, then more recent relevant verification, with hospital ID as a final deterministic tie-break.

Travel Golden Hour flags use `travel_min > 60`. The 60-minute value is an **ASSUMPTION**, not a clinical guarantee or automatic disqualification.

### TTL and staleness

`age_min = now - verified_at`; `ratio = age_min / ttl_minutes`.

| Condition | Treatment |
| --- | --- |
| `ratio > 1` | Expired; equivalent to unavailable for relevant needs; +10 staleness minutes per relevant need-field |
| `0.5 <= ratio <= 1` | `+3 * ratio` staleness minutes per relevant field |
| `ratio < 0.5` | No staleness penalty |
| Missing or invalid `verified_at` | Unknown effective status and +10 minutes |
| Aggregate staleness | Capped at 30 minutes |

| Capability field | TTL minutes |
| --- | ---: |
| ICU | 30 |
| CT | 240 |
| Neurosurgery | 1440 |
| Burns | 1440 |
| BloodBank | 720 |
| Orthopaedics | 1440 |
| Paediatric | 1440 |
| TraumaBay | 720 |

All TTL values are PoC assumptions requiring operational validation. Rings show record freshness, not actual hospital readiness.

### Unstable fallback

When responding is no, heavy bleeding is yes, or trapped is yes, stabilisation-capable means fresh TraumaBay **and** fresh BloodBank. The router prefers the nearest non-blocked stabilisation-capable hospital within the Golden Hour assumption. If none is within it, the nearest non-blocked stabilisation-capable option is preferred and flagged **Golden Hour exceeded — stabilisation destination; prepare transfer**. If no suitable non-blocked option exists, escalation is flagged rather than auto-dispatching.

### Audit chain

Each event contains `seq`, `ts_iso`, `incident_id`, `type`, `payload`, `prev_hash`, and `hash`.

```text
canonical = JSON.stringify(sorted keys, no spaces)
hash = sha256_hex(prev_hash + canonical(payload + seq + type + ts_iso + incident_id))
GENESIS prev_hash = 64 zeros
```

Metadata overrides same-named payload keys. The audit viewer recomputes the global chain before applying an incident filter and reports VALID or TAMPERED with the first bad sequence. Tamper simulation exists only in tests. Hash chaining is tamper evidence, not tamper-proof storage.

### Privacy and safety

- Random incident ID only; no patient names, phone numbers, photos, or plate numbers.
- Input normalization constructs a fresh allowed-field object and discards unexpected identity fields.
- Audit payloads exclude precise origin coordinates and landmark text.
- Verifier values are role codes rather than personal names.
- Every main screen carries the mandatory banner; handoff print/PDF and JSON exports embed it as well.
- DPDP Act 2023 and applicable rules status is **UNVERIFIED — legal review required**.

### Concrete API routes

| Route | Purpose |
| --- | --- |
| `GET /api/health` | Version, time, and active `supabase` or `memory` store |
| `POST /api/intake` | Normalize intake, classify, create random incident ID, append audit |
| `POST /api/sms-parse` | Parse the documented synthetic numeric grammar |
| `GET /api/hospitals` | Hospitals, capabilities, TTL age ratios, and seed notice |
| `POST /api/route/rank` | Travel matrix, transparent ranking, blocked list, audit |
| `POST /api/incidents/[id]/confirm` | Validate confirmation/override and generate handoff |
| `GET /api/handoff/[id]` | Confirmed handoff JSON |
| `GET /api/audit?incident_id=` | Events and global-chain verification |
| `POST /api/hospitals/[id]/capability` | Role-coded capability verification and audit |
| `POST /api/demo/expire` | Age a synthetic field and append `demo_expiry` |
| `POST /api/demo/reverify` | Re-verify a synthetic field and append audit |
| `GET/POST /api/simulate` | Deterministic benchmark; POST also stores and audits the run |
| `GET /api/evidence` | Controlled assumptions and unverified evidence register |

## 4. Setup and run

### Local development

Requirements: Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`; Node.js 22.22.3 is used for the recorded local release checks and Node.js 26 for Vercel.

```bash
git clone https://github.com/priyanshu098-tech/CRASHRIGHT-AI.git
cd CRASHRIGHT-AI
npm install
cp .env.example .env.local
npm test
npm run typecheck
npm run build
npm run dev
```

Open `http://localhost:3000`. Leave all Supabase values blank to use the automatic seeded memory fallback.

### Environment

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

`SUPABASE_SERVICE_ROLE_KEY` is server-only. Never place it in a client variable, client component, README, or public repository.

### Supabase schema and seed

In the Supabase SQL editor, apply these files in order:

1. `supabase/schema.sql`
2. `supabase/seed.sql`

Alternatively, after applying the schema and configuring `.env.local`:

```bash
npm run seed
```

To regenerate the deterministic SQL seed after intentionally changing `lib/seed.ts`:

```bash
npm run seed:sql
```

The schema creates collision-safe `public.crashright_hospitals`, `public.crashright_hospital_capabilities`, `public.crashright_incidents`, `public.crashright_audit_events`, and `public.crashright_simulation_runs` tables, with indexes, an append-only audit trigger, and server-only RLS settings with no public policies. The prefix is retained so the same migration can be applied safely to a shared project without colliding with unrelated table names. The recorded release uses the dedicated free Supabase project `lsxbilkxixqfkgrskbqy` in `ap-south-1`; no pre-existing table is altered. Production identity and least-privilege policies remain a hardening task. If Supabase is unreachable, the application degrades to memory and `/api/health` reports `memory`.

### Vercel deployment

The connected Vercel integration can create a Next.js project from the Git repository with the default build command `next build`. Equivalent CLI steps are:

```bash
npm install --global vercel
vercel link
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SUPABASE_SERVICE_ROLE_KEY
vercel env add NEXT_PUBLIC_APP_URL
vercel --prod
```

Set each variable for the intended environments. `NEXT_PUBLIC_APP_URL` should be the canonical deployed origin. No paid API is required.

### Release verification

```bash
npm test
npm run typecheck
npm run build
NEXT_PUBLIC_APP_URL=https://YOUR_DEPLOYED_ORIGIN npm run verify:links
```

`verify-links` checks the principal pages, health, and two identical deterministic simulation GET responses.

## 5. Data or components

### Geographic seeds

Public hospital names and approximate coordinates are used only as geographic seeds. **Every capability field is PoC seed data — verify with hospital.** No endorsement is implied.

| ID | Hospital geographic seed | Lat | Lon | Segment |
| --- | --- | ---: | ---: | --- |
| `aiims-bhubaneswar` | AIIMS Bhubaneswar | 20.2286 | 85.8289 | Bhubaneswar |
| `capital-bhubaneswar` | Capital Hospital Bhubaneswar | 20.2660 | 85.8400 | Bhubaneswar |
| `kims-bhubaneswar` | KIMS Bhubaneswar | 20.2440 | 85.7850 | Bhubaneswar |
| `sum-ultimate` | Sum Ultimate Medicare | 20.3000 | 85.8200 | Bhubaneswar |
| `scb-cuttack` | SCB Medical College Cuttack | 20.4650 | 85.8830 | Cuttack |
| `ashwini-cuttack` | Ashwini Hospital Cuttack | 20.4750 | 85.8650 | Cuttack |
| `khordha-dhh` | Khordha District Headquarters Hospital | 20.1830 | 85.6160 | Khordha |
| `tangi-chc` | Tangi Community Health Centre | 20.1500 | 85.5500 | Tangi, approximate |

The seed includes unavailable Neurosurgery, expired CT, expired ICU, limited Tangi capabilities, and a fully capable but farther synthetic option. Timestamps are relative to store initialization so fresh, ageing, red, and expired states are visible. Demo controls expire or re-verify nearest-hospital CT and append audit events.

### Travel estimates

The server first attempts the OSRM public demo table API with a timeout and short-lived cache. If it succeeds, OSRM duration minutes are used and labelled as OSRM estimates. If it fails, every hospital uses:

```text
travel_min = haversine_km * 1.35 / 45 km/h * 60
```

The result is labelled `fallback` and **Estimated PoC fallback — haversine × 1.35 at 45 km/h; not live traffic**. Simulation always uses this deterministic fallback and never calls OSRM.

### Simulation

`lib/simulation.ts` uses mulberry32 seed 108. Mechanism weights are two-wheeler 45, car/jeep 25, bus/truck 10, pedestrian hit 15, and other 5. Critical flags, injured count, age band, corridor origin jitter, and time of day are seeded. Capability expiry overlays are repeatable and no hospital is protected to force a favourable result. The fixed capability timestamp makes repeated output byte-identical.

### Source map

- Domain: `lib/classifier.ts`, `lib/routing.ts`, `lib/ttl.ts`, `lib/simulation.ts`.
- Infrastructure: `lib/store.ts`, `lib/supabase.ts`, `lib/osrm.ts`, `lib/audit.ts`.
- Interface: `components/` and `app/`.
- Persistence: `supabase/schema.sql`, `supabase/seed.sql`, `scripts/seed.ts`.
- Verification: `tests/`, `scripts/verify-links.ts`.
- Governance: `docs/SAFETY.md`, `docs/EVIDENCE_LEDGER.md`, `docs/JUDGE_ATTACKS.md`.

No paid APIs, heavy chart library, patient identity service, or external SMS gateway is used.

## 6. Results

### Recorded local verification — 2026-12-18

| Check | Exact result |
| --- | --- |
| `npm test` | 7 test files passed; 30 tests passed; 0 failed; 0 skipped |
| `npm run typecheck` | Passed with strict TypeScript |
| `npm run build` | Passed; Next.js 16.5.3 optimized production build compiled and generated all routes |

The tests cover classifier rules and unknown evidence, TTL boundaries, stale-versus-fresh ranking, capability blocks, unstable fallback, Golden Hour flags, penalty caps, override enforcement, handoff/audit creation, chain tamper detection, SMS parsing, simulation determinism, mandatory handoff content, identity-key exclusion, audit-location exclusion, and API health.

### Deterministic simulated output — seed 108, 100 cases

**SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION**

| Metric | Recorded value | Count / denominator |
| --- | ---: | --- |
| `mismatch_avoided_pct` | 98.21% | 55 / 56 nearest-HIGH-critical-gap cases |
| `avg_travel_delta_min` | +12.82 min | Mean across 100 cases with a recommendation |
| `golden_hour_violation_pct` | 0.00% | 0 / 100 cases with a recommendation |
| `simulated_transfer_risk_exposure_reduction_pct` | 98.21% | 55 / 56 nearest-gap cases; simulated surrogate |
| `no_recommendation_cases` | 0 | 0 / 100 |

The mismatch and transfer-surrogate percentages use the 56 cases where NEAREST lacks at least one HIGH critical need as their denominator. The transfer-risk measure means only that CRASHRIGHT avoids `capability_block` in the model. Positive travel delta means additional estimated travel relative to NEAREST.

These high surrogate values are produced by the synthetic hospital set, corridor geometry, seed, and heuristic. They are not measured performance, clinical validation, or patient-outcome evidence. The complete case table and definitions are available from `GET /api/simulate?seed=108` and the Simulation download.

### Failure modes and limits

| Limit | Consequence |
| --- | --- |
| Synthetic capability seeds | Ranking demonstrates arithmetic, not actual receiving readiness |
| Heuristic weights and TTL values | Not clinically validated and require governance |
| OSRM public demo | No service-level guarantee; fallback can differ from road reality |
| Memory fallback | Ephemeral and potentially inconsistent across serverless instances |
| Supabase append sequence | PoC read-then-insert chain append needs transactional serialization for concurrent production writes |
| Confirmation UI | No authenticated dispatcher identity or authorisation |
| Hash chain | Tamper evidence without external anchoring is not tamper-proof storage |
| SMS and Odia | Synthetic grammar and machine-drafted labels; no operational or medical approval |
| Simulation | Synthetic surrogates only; no clinical or operational effectiveness conclusion |
| Legal and public statistics | DPDP review and exact MoRTH citations remain open publication blockers |

## 7. Demo and pitch links

- Live Vercel URL: **[INSERT LIVE VERCEL URL]**
- Google Drive demo: **[INSERT GOOGLE DRIVE DEMO LINK]**
- Pitch deck: **[INSERT PITCH DECK LINK]**
- Release evidence and deployment status: `RELEASE_REPORT.md`
- Guided presenter flow: `docs/DEMO_SCRIPT.md`

| Deep link | Demonstration |
| --- | --- |
| `/?demo=intake` | Client-side redirect to prefilled intake |
| `/dispatcher?demo=intake` | Prefill without automatic submit |
| `/dispatcher?demo=staleFlip` | Auto intake/rank, nearest CT expiry after two seconds, re-rank |
| `/simulation?demo=run` | Auto-run seed 108 |
| `/audit?demo=show` | Load and verify the latest chain |

### UI schematic

![CRASHRIGHT AI UI schematic — not a product screenshot](docs/ui-schematic.svg)

This is a labelled UI schematic, not a captured product screenshot. Replace it with reviewed Playwright captures when release screenshots are required.

## 8. Team

- **[YOUR NAME — ROLE]**
- Partner contact: **[INSERT PARTNER EMAIL]**
- Medical governance reviewer: **[INSERT NAME AND ROLE AFTER REVIEW]**
- Qualified legal/privacy reviewer: **[INSERT NAME AND ROLE AFTER REVIEW]**

Assistant-generated PoC code requires human engineering, medical, security, legal, and operational review before any external operational use.
**[INSERT NAME AND ROLE AFTER REVIEW]**

Assistant-generated PoC code requires human engineering, medical, security, legal, and operational review before any external operational use.
