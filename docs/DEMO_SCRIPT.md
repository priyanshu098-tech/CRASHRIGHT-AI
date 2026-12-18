# CRASHRIGHT AI — Demonstration Script

## Opening disclosure

Say: “This is a decision-support Proof of Concept, not a diagnosis or dispatch replacement. Hospital capabilities are synthetic seeds, the benchmark is simulated, and a dispatcher must confirm every destination. The ER team assesses on arrival.”

Use the synthetic demo data only. Do not enter real patient information during a presentation.

## 1. Command Center — 45 seconds

Open `/`.

- Point to the NH-16 schematic and the four corridor segments.
- Explain the four-stage pipeline: intake, probable needs, transparent rank, human-confirmed handoff.
- Open Evidence from the navigation and show that assumptions and unverified citations are visible rather than hidden.

## 2. Prefilled intake — 60 seconds

Open `/?demo=intake`. It redirects to `/dispatcher?demo=intake` and prefills a car/jeep scenario at an approximate AIIMS geographic seed.

- Review mechanism, critical observations, injured count, age band, and origin.
- Select Web 3-Tap, SMS Numeric, and Operator tabs.
- In SMS Numeric, choose **Preview parser** for `1 2 3`. Explain that this is a synthetic local grammar and no SMS is sent.
- In Operator, expand the call-script placeholder and read the NOT APPROVED warning.
- Return to Web 3-Tap and choose **Create intake + classify needs**.
- Inspect probable needs, strength labels, reasons, and missing evidence. These are not diagnoses.

## 3. Transparent ranking — 60 seconds

Choose **Rank receiving hospitals**.

- Read the formula: travel + capped mismatch + capped staleness.
- Expand a hospital's need-level evidence.
- Compare travel, mismatch, staleness, total cost, field status, age ratio, TTL, and flags.
- Note whether travel source is `osrm` or `fallback`; both are estimates.
- Show the separate blocked list and explain that blocked selection requires an override reason.

## 4. Automatic stale-CT flip — 60 seconds

Open `/dispatcher?demo=staleFlip` in a fresh view.

The page automatically creates the demo intake, ranks hospitals, waits two seconds, expires CT at the nearest hospital, and ranks again.

- Watch the animated rank reorder and changed CT rows.
- Open Audit in another tab if a live event view is useful.
- Choose **Re-verify CT at nearest hospital** and rank again to reverse the synthetic state.
- Explain that the control changes PoC seed state and appends an audit event; it does not contact a hospital.

If the demo uses Supabase, expiry persists. Always re-verify the demo field after presenting. Memory fallback can reset between serverless requests.

## 5. Confirmation and ER handoff — 60 seconds

- Confirm the recommended destination as dispatcher, or select another option and choose a reason code.
- Open **Printable ER handoff**.
- Show the mandatory banner, destination, observations, probable needs, missing evidence, pre-arrival review, confirmation, and audit sequence.
- Use **Print / save PDF** or **Download JSON**. Both contain the mandatory notice.
- Emphasise that authenticated dispatcher identity is not implemented in this PoC.

## 6. Audit chain — 45 seconds

Open `/audit?demo=show`.

- Choose **Verify chain** and show VALID.
- Copy a short hash control to reveal the full hash through the button title or clipboard.
- Filter by the random incident ID; explain that the global chain is verified before filtering.
- State that tamper simulation is confined to automated tests and that hash chaining is tamper evidence, not tamper-proof storage.

## 7. Simulated benchmark — 60 seconds

Open `/simulation?demo=run`.

- Read **SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION** before discussing any number.
- Run seed 108 again and show deterministic output.
- Explain each denominator and the positive travel delta.
- Download JSON and inspect the 100-row case table.
- State explicitly that high surrogate values are model-driven and are not patient-outcome evidence.

## 8. Evidence and close — 45 seconds

Open `/evidence`.

- Show ASSUMPTION parameters, blank MoRTH citation fields, and DPDP legal-review status.
- Open several judge attacks, especially synthetic capabilities, fallback behaviour, overrides, simulation limits, and audit security.
- Close with the required human fill-ins and production governance gate.

## Deep-link reference

| URL | Behaviour |
| --- | --- |
| `/?demo=intake` | Client-side redirect to the prefilled dispatcher intake |
| `/dispatcher?demo=intake` | Prefill only; no automatic submit |
| `/dispatcher?demo=staleFlip` | Auto intake, rank, two-second CT expiry, re-rank |
| `/simulation?demo=run` | Auto-run deterministic seed 108 |
| `/audit?demo=show` | Load and verify the latest available chain |

All demo automation is client-initiated. No destructive audit control is exposed.
