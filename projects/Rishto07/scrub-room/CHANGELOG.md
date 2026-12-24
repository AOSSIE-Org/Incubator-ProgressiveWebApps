# Changelog

## 0.3.0-apex — 2026-12-23 (Phase 08: Apex Release Candidate)
### Added
- Copied official **unsigned** `CAA.md` into `projects/Rishto07/scrub-room/CAA.md` for manual human review and signature.
- Added minimal AOSSIE attribution footer (`src/components/Footer.tsx`) with `Privacy`, `Terms of Use`, `Share`, and `Support AOSSIE` links.
- Added `xOllama (:22434)` CSP allowance and UI endpoint presets alongside `Ollama (:11434)`.
- Tightened `buildContextualReviewPrompt()` to emit atomic single-entity findings and single enum categories (live-verified on `xollama` + `phi4-mini:latest`).
- Added consolidated `APEX_REPORT.md` with PR description draft and Discord announcement draft.

## 0.3.0 — 2026-12-23 (Phase 06: Vision)
### Added
- Dedicated **Screenshot Privacy Workspace** (`Transcripts` | `Screenshots` tab): PNG/JPEG/WebP import (drag-drop, file picker, `Ctrl+V` clipboard), multi-image strip, interactive drag-to-draw opaque masking, Mask/Keep/Delete regions, Original vs Sanitised preview, and permanent offscreen `<canvas>` export stripping EXIF/XMP/original bytes.
- Lazy-loaded offline OCR engine (`tesseract.js` v7) in Web Worker with cancellation & word bounding-box mapping (`src/core/vision/ocrEngine.ts`).
- Separate **Browser LLM** pathway (`src/core/providers/browserLlmProvider.ts`, `onnx-community/Qwen2.5-0.5B-Instruct`, `isGenerativeLLM = true`), clearly distinguished from **Browser NER** (`Xenova/bert-base-NER`, `isGenerativeLLM = false`).
- Restored mobile **Undo/Redo** buttons inside the editor toolbar (`<640px`).
- Added `vision.test.ts` (pixel overwrite verification, validation, bbox mapping), `benchmark_v3.test.ts`, and expanded Playwright E2E to 8 tests (incl. screenshot upload + opaque mask + axe-core).
- Added `VISION_ARCHITECTURE.md`, `LIVE_AI_VALIDATION.md`, `OCR_VALIDATION.md`, `IMAGE_PRIVACY_AUDIT.md`, `BENCHMARK_V3.md`, `TRANSCRIPT_AUDIT.md`, and `PHASE06_REPORT.md`.

## 0.2.0 — 2026-12-23 (Phase 05: Intelligence)
### Added
- Renamed project directory to `projects/Rishto07/scrub-room/` per AOSSIE kebab-case convention.
- Modular AI provider abstraction (`src/core/aiProvider.ts`) with strict JSON validation, hallucinated-span rejection, prompt-injection delimiters, timeout/cancellation, and typed errors.
- Hybrid finding engine (`src/core/hybridEngine.ts`) with duplicate deduplication, deterministic-wins overlap resolution, provenance labels, and stale-finding invalidation on edit.
- Browser-local ONNX NER provider (`@huggingface/transformers`, `Xenova/bert-base-NER`, clearly labeled non-LLM classifier) with WebGPU/WASM fallback, mobile warning, explicit download consent, and cache delete.
- Local Ollama provider (`src/core/providers/ollamaProvider.ts`) with localhost-only enforcement, model discovery, and structured review.
- Optional Cloud BYOK provider (`src/core/providers/cloudProvider.ts` — OpenAI & Gemini) with mandatory per-call consent, pre-redacted payload preview, and header-only RAM API keys.
- Benchmark V2 (`npm run benchmark:v2`, 40-case dev vs held-out split incl. contextual blind spots) and 11 new AI provider unit tests (27/27 total passing).
- Added `AI_PROVIDERS.md`, `THREAT_MODEL.md`, `BENCHMARK_V2.md`, `CREDITS.md`, and `PHASE05_REPORT.md`.

### Fixed During Verification
- Excluded `transformers.web-*.js` and `ort-*` WASM binaries from initial app-shell precache so rules-only offline shell stays ~110 kB gzip.
- Hid Undo/Redo buttons on `<640px` to prevent mobile header overlap when AI Review button is present.

## 0.1.0 — 2026-12-23 (Phase 04: Genesis)
### Added
- React 19 + strict TypeScript + Vite + Tailwind CSS v4 static PWA (`base: './'`).
- Deterministic detection engine (`src/core/detectors.ts`) covering 10 sensitive categories + manual redaction.
- Off-main-thread Web Worker (`src/workers/detection.worker.ts`) with synchronous fallback.
- Consistent in-memory pseudonymisation (`[EMAIL_001]`, `[SECRET_001]`, etc.).
- Multi-format transcript importer (plain text, Markdown headings, role prefixes, JSON array, JSON `messages`).
- AOSSIE `prompts/NNNN-role.md` ZIP export + verification (`fflate`) and sanitised Markdown export.
- Accessible 3-pane desktop & mobile drawer review workspace with undo/redo, search, category filter, keyboard shortcuts, and light/dark themes.
- Build-time asset precaching service worker (`public/sw.js` + `vite.config.ts`).
- Unit tests, synthetic benchmark, and Playwright E2E/axe/XSS/offline verification.

### Fixed During Verification
- Added `aria-label="Export sanitised archive"` on mobile Export icon button.
- Added `max-w-full break-all` on highlighted token buttons to eliminate mobile horizontal overflow.
- Fixed service worker offline reload by pre-caching hashed Vite `dist/assets/*` bundles and restricting HTML fallback strictly to `navigate` requests.
- Removed `frame-ancestors` from `<meta>` CSP tag to eliminate browser console errors.
