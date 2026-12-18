# CRASHRIGHT AI — submission package

## Primary deliverables

- `CRASHRIGHT_AI_Pitch_Deck.pptx` — 10 slides, speaker notes and 14 visible-label hyperlinks.
- `CRASHRIGHT_AI_Pitch_Deck.pdf` — matching 10-page PDF with 14 link annotations.
- `CRASHRIGHT_AI_Demo.mp4` — 119.87s, 1280×720, 30 fps, English narration and optional English mov_text captions.
- `CRASHRIGHT_AI_Demo.srt` — eight sidecar caption cues matched to the narration timeline.
- `CRASHRIGHT_AI_QR_Codes.png` and `docs/pitch-assets/qr/` — seven route/repository QR assets; slide QR images are also included.

## Validation

File QA status: **PASS** — 122 passed checks, 2 explicitly recorded external-verification warnings, 0 failures.

- PPTX/PDF targets, notes, safety banners, formula and placeholder scans passed.
- Every QR image decoded to its exact intended target.
- Full audio/video decode passed; 3596 frames; mean audio -16.0 dB and peak -1.4 dB.
- Segment midpoint image comparisons and decoded contact sheets are saved under `docs/pitch-assets/`.
- Caption text/timing and independent waveform correlations are recorded in `docs/pitch-assets/validation-report.json`.
- SHA-256 hashes are in `docs/pitch-assets/submission-manifest.json`.

## Evidence boundaries — read before presenting

**Decision support. Not a diagnosis. ER team to assess on arrival.**

Product footage and the complete stale-flip/confirmation/handoff capture are from the **local build with synthetic PoC data**. Independent web retrieval reached all seven public targets, but fresh incognito Chromium checks failed in the sandbox. Deployed guided end-to-end completion remains **UNVERIFIED**; public audit events alone are not interactive proof. Synthetic TTL states are time-dependent and must be reviewed before a live demo.

The 100-case result is a **SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION**. Capability values are synthetic; travel fallback, 60 minutes, penalties, caps and TTLs are assumptions. No live 108/SMS integration, clinical validation, patient-outcome benefit, novelty/uniqueness, DPDP compliance, production security approval, or hospital endorsement is claimed. Clinical, 108 and legal reviewers and a partner contact are not yet named; partner scope, hardware and permissions require confirmation.

## Rebuild and revalidate

Use the Python environment containing the document, QR, image, OpenCV and FFmpeg dependencies:

```bash
python scripts/build_pitch_deck.py
python scripts/build_pitch_video.py
python scripts/validate_submission.py
```

The deck builder renders all ten final PDF pages before the video builder consumes them. The video builder decodes/re-encodes concatenated segments to avoid H.264 stream-copy timestamp defects. The final mux stream-copies the reviewed audio/video and writes fresh metadata.
