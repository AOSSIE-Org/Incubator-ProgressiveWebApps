# Release Candidate Summary — ScrubRoom `v0.3.0-rc1`

- **Target:** `AOSSIE-Org/Incubator-ProgressiveWebApps` → `projects/Rishto07/scrub-room/` (Idea I1)
- **Date:** `2026-12-23`
- **License:** `GPL-3.0-only`

## Capability Matrix

| Capability | Implemented | Component-Tested | Integration-Tested | Live-Verified | Status |
|---|---|---|---|---|---|
| Deterministic Text Redaction (22 rules) | Yes | Yes | Yes | Yes | **READY** |
| Consistent In-Memory Pseudonymisation | Yes | Yes | Yes | Yes | **READY** |
| AOSSIE `prompts/` ZIP Export + Verify | Yes | Yes | Yes | Yes | **READY** |
| Screenshot Privacy Workspace + Opaque Export | Yes | Yes | Yes | Yes | **READY** |
| Offline App-Shell PWA (`sw.js`) | Yes | Yes | Yes | Yes | **READY** |
| Accessibility (`wcag2a`/`wcag2aa` axe) | Yes | — | Yes | Yes | **READY** |
| Mobile Undo/Redo & Responsive Layout | Yes | — | Yes | Yes | **READY** |
| Local LLM via **xOllama** (`phi4-mini:latest`) | Yes | Yes | Yes (mock) | **Yes (CPU, 12.7s)** | **READY (note Vulkan quirk)** |
| Browser NER (`Xenova/bert-base-NER`) | Yes | Yes | UI verified | Pending consent download | **BLOCKED (Download)** |
| Browser LLM (`Qwen2.5-0.5B-Instruct`) | Yes | Yes | UI verified | Pending consent download | **BLOCKED (Download)** |
| Offline OCR (`tesseract.js` v7) | Yes | Yes (bbox map) | UI verified | Pending traineddata download | **BLOCKED (Download)** |
| Cloud BYOK (OpenAI / Gemini) | Yes | Yes (mock) | UI verified | No live key | **BLOCKED (Credentials)** |

## Release Candidate Verdict
**`CONDITIONAL GO — SPECIFIC BLOCKERS REMAIN`**
- Zero critical code, privacy, or build defects remain.
- Remaining items are human-side submission/live-asset gates listed in [REMAINING_BLOCKERS.md](REMAINING_BLOCKERS.md).
