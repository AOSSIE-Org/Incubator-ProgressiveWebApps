# ScrubRoom

A privacy-first, local-only Progressive Web App that helps developers prepare AI coding conversations and screenshots for safe public sharing and open-source contributions.

```text
IMPORT → DETECT → REVIEW → REDACT → VALIDATE → EXPORT
```

## Features

- **Multi-format import:** Paste plain text, load a synthetic demo, drag-and-drop or upload `.txt`, `.md`, or documented JSON (`[{ role, content }]` or `{ messages: [...] }`).
- **Deterministic local detection (Web Worker):** Detects private key blocks, cloud/DB connection URIs, API keys/tokens (GitHub, OpenAI/Anthropic, AWS, Google, Slack, Stripe, JWT), auth headers, env secret assignments, email addresses, international & Indian phone numbers, PAN/SSN/Aadhaar patterns, IPv4/IPv6 addresses, and user-specific Windows/Unix paths.
- **Screenshot OCR & redaction workspace:** Client-side Tesseract.js OCR + manual bounding-box redaction and metadata stripping.
- **Optional AI-assisted review (Idea I1):**
  - **Rules Only** (default, 100% deterministic, zero network calls)
  - **Browser NER** (`Xenova/bert-base-NER`, opt-in download)
  - **Browser LLM** (`onnx-community/Qwen2.5-0.5B-Instruct`, opt-in download)
  - **Local Ollama** (localhost-validated endpoints)
  - **Cloud BYOK** (OpenAI / Gemini; in-memory API key only, deterministic pre-redaction, payload preview + explicit per-call consent)
- **Human review workspace:** 3-pane desktop layout + responsive mobile drawer, inline clickable highlights, accept/reject individual findings, accept by category, manual redaction from text selection, undo/redo, search/filter, keyboard shortcuts (`[`, `]`, `a`, `r`, `Ctrl+Z`, `Ctrl+Y`), light/dark themes.
- **Session-consistent pseudonymisation:** Repeated identical values map to stable placeholders (`[EMAIL_001]`, `[SECRET_001]`, `[CREDENTIAL_001]`). Reverse maps remain strictly in RAM and are never exported.
- **AOSSIE `prompts/` ZIP export:** Generates `prompts/0001-prompt.md`, `prompts/0002-response.md`, etc. with ordering validation, missing-response warnings, ZIP integrity re-verification, and sanitised Markdown export.
- **Offline PWA:** Pre-caches the static app shell via service worker (`vite.config.ts` build-time manifest injection). Never caches imported user documents.

## Stack Choice (Incubator Deviation Note)

AOSSIE's incubator README prefers SvelteKit static adapter as a non-binding preference. **ScrubRoom** uses **React 19 + strict TypeScript + Vite + Tailwind CSS v4** to leverage accessible React testing tooling (`vitest`, `jsdom`, `@axe-core/playwright`), rapid contributor familiarity, and zero-backend static builds (`base: './'` for GitHub Pages subdirectories).

## Live Demo & Video

- **Live Demo (GitHub Pages):** [https://rishto07.github.io/scrub-room/](https://rishto07.github.io/scrub-room/)
- **Demo Video (25s walkthrough on PR #1):** [Watch on `AOSSIE-Org/Incubator-ProgressiveWebApps#1`](https://github.com/AOSSIE-Org/Incubator-ProgressiveWebApps/pull/1)
- **Standalone mirror:** [https://github.com/Rishto07/scrub-room](https://github.com/Rishto07/scrub-room)

## Screenshots

| Desktop Review Workspace | AI Review Panel | Export Modal | Mobile Review |
|---|---|---|---|
| ![Desktop Review](screenshots/desktop-review.png) | ![AI Review Panel](screenshots/desktop-ai-panel.png) | ![Export Modal](screenshots/desktop-export.png) | ![Mobile Review](screenshots/mobile-review.png) |

Additional captures in [`screenshots/`](screenshots/): `desktop-import.png`, `desktop-screenshots.png`, `desktop-xollama-live.png`, `desktop-ocr-live.png`, `desktop-ner-live-fixed.png`, `desktop-llm-live.png`, `mobile-import.png`, `mobile-ai-panel.png`, `mobile-screenshots.png`.

## Architecture

```text
+-------------------+     +---------------------------+     +-------------------------+
|   Transcripts     | --> | Deterministic Worker      | --> | Human Review Workspace  |
| .txt/.md/JSON     |     | (23 rules + allowlists)   |     | Presets, J/K, Space,    |
+-------------------+     +---------------------------+     | Undo/Redo, Copy Redacted|
                                   |                        +-------------------------+
                          Optional v (opt-in only)                       |
                          Browser NER / Browser LLM /                    v
                          Local Ollama / Cloud BYOK         Pseudonymised Export
                                                            (prompts/ ZIP + Markdown)

+-------------------+     +---------------------------+     +-------------------------+
|   Screenshots     | --> | Offscreen Canvas Prep     | --> | Canvas Flattening Export|
| PNG/JPEG/WebP     |     | (upscale + dark invert)   |     | Opaque #111111 mask,    |
+-------------------+     +------------+--------------+     | EXIF/XMP/ICC stripped   |
                                       v                    +-------------------------+
                          Lazy Tesseract.js Worker
                          (Cancel + Progress + Merge)
```

## Benchmarks (Real Local Measurements)

See [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) for full methodology and reproduction steps.

| Suite | Precision | Recall | F1 | Latency |
|---|---|---|---|---|
| 30-case synthetic suite (`benchmark_30.test.ts`) | **`1.000`** | **`0.960`** | **`0.980`** | **`20.35 ms / 10 KB`** |
| OCR dark/light & 2× scale-back fixture | — | **`2/2 (100%)`** | — | — |
| Held-out structured (`benchmark_v2.test.ts`) | `1.000` | `0.909` | `0.952` | — |

## Keyboard Shortcuts

| Action | Shortcut |
|---|---|
| Next / previous finding | `J` / `K` or `]` / `[` |
| Toggle redact / keep | `Space` |
| Accept / reject finding | `A` / `R` |
| Re-run local scan | `Ctrl/Cmd + Enter` |
| Undo / Redo | `Ctrl+Z` / `Ctrl+Y` |
| Cheat-sheet modal / close modal | `?` / `Esc` |

## Run Locally

```bash
npm install
npm run dev          # local dev server
npm run typecheck    # strict tsc --noEmit
npm run lint         # eslint .
npm test             # vitest unit, integration & synthetic benchmark
npm run build        # production static build in dist/
npm run test:e2e     # Playwright desktop + mobile + axe + offline tests
```

## License & Submission Status

- Licensed under **GPL-3.0-only** to match `AOSSIE-Org/Incubator-ProgressiveWebApps`.
- See [`ProjectStatus.md`](ProjectStatus.md), [`PRIVACY.md`](PRIVACY.md), [`SECURITY.md`](SECURITY.md), [`AI_USAGE.md`](AI_USAGE.md), and [`brand/Brand.md`](brand/Brand.md).
- **Historical Reports:** Earlier phase engineering notes are preserved under `docs/archive/`.
