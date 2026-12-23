# Maintainer Knowledge Handover — ScrubRoom

A concise technical guide + **20 realistic AOSSIE maintainer Q&As** grounded directly in the implementation.

## Architecture Recap
- **UI:** React 19 + strict TypeScript + Tailwind CSS v4 (`src/App.tsx`, `src/components/*`). Chosen for mature accessible testing (`vitest`, `jsdom`, `@axe-core/playwright`) and clean contributor onboarding; static Vite build (`base: './'`) deploys to GitHub Pages subdirectories.
- **Deterministic Engine:** 22 ReDoS-safe rules in `src/core/detectors.ts`, run inside `src/workers/detection.worker.ts` (synchronous fallback if Worker unavailable).
- **Pseudonymisation:** `PseudonymSession` (`src/core/pseudonymizer.ts`) maps identical values consistently within a session (`[SECRET_001]`, `[EMAIL_001]`). Reverse map lives strictly in RAM and is never exported.
- **Export:** `fflate` creates `prompts/NNNN-(prompt|response|system|message).md` ZIPs (`src/core/exporter.ts`), enforces a strict path allowlist, and re-verifies entries with `unzipSync`.
- **AI Providers:** `src/core/aiProvider.ts` (prompt-injection delimiters, strict JSON/substring validation) + `browserProvider.ts` (`Xenova/bert-base-NER`, non-LLM), `browserLlmProvider.ts` (`Qwen2.5-0.5B-Instruct`, LLM), `ollamaProvider.ts` (localhost `:11434` / xOllama `:22434`), `cloudProvider.ts` (OpenAI / Gemini BYOK, RAM-only header keys, mandatory per-call consent).
- **Vision / OCR:** `src/core/vision/ocrEngine.ts` (lazy-loaded `tesseract.js` v7 worker + padded bbox mapping) + `imageSanitizer.ts` (permanent offscreen `<canvas>` opaque masking stripping EXIF/XMP/original bytes).

## 20 Realistic AOSSIE Maintainer Questions & Answers

1. **Why React instead of the preferred SvelteKit static adapter?** React was already built cleanly with strict TS, Vitest/jsdom, and `@axe-core/playwright`; AOSSIE's incubator README explicitly marks SvelteKit as a preference, and the deviation is justified in `README.md`.
2. **Does ScrubRoom upload user transcripts anywhere?** No. Default mode is 100% memory-only offline deterministic scanning. Even Cloud BYOK is opt-in, pre-redacted, previewed, and requires explicit per-call consent.
3. **Why not just prompt ChatGPT to redact a transcript?** Pasting raw secrets into a cloud LLM leaks the exact secrets you are trying to protect. ScrubRoom runs deterministically offline first with consistent pseudonyms and strict AOSSIE `prompts/` ZIP formatting.
4. **How do you prevent regex ReDoS attacks?** Rules avoid nested unbounded quantifiers, and imports are capped at 5 MB / 250k chars per message / 5k total findings.
5. **How do you guarantee the reverse pseudonym map never leaks?** It is a local `Map` inside `PseudonymSession` with zero serialization, zero IndexedDB persistence, and an export allowlist accepting only `prompts/NNNN-*.md`.
6. **What happened with the Browser NER offset bug?** BERT WordPiece split `Priya` and produced a shifted offset (`riy••••kh`). `alignNerEntityToSource()` now validates substrings, expands continuation tokens to full word boundaries, tracks used ranges for duplicates, and rejects ambiguous mappings.
7. **Is `Xenova/bert-base-NER` an LLM?** No — it is explicitly labeled `isGenerativeLLM = false` (token-classification NER). `onnx-community/Qwen2.5-0.5B-Instruct` (`isGenerativeLLM = true`) is the separate generative Browser LLM pathway.
8. **How do you prevent prompt injection inside imported transcripts?** Transcripts are wrapped in `<UNTRUSTED_TRANSCRIPT>` delimiters, system instructions tell models to ignore embedded commands, and `parseAndValidateLLMOutput()` verifies every quote verbatim against source text.
9. **What happens if a local provider fails?** ScrubRoom shows a typed error and **never** silently falls back to cloud AI.
10. **Why does CSP include `blob:` and `https://*.hf.co`?** Live Chromium tests proved ONNX Runtime Web spawns WASM workers from `blob:` URLs and Hugging Face redirects model weight fetches to `us.aws.cdn.hf.co`.
11. **Does the Service Worker cache user documents?** No. `public/sw.js` only precaches the static app shell (`index.html`, JS, CSS, icon, manifest) and excludes `transformers.web-*`, `ort-*`, and `tesseract*`.
12. **How do you prevent XSS from malicious transcripts?** Everything renders as React text nodes (zero `dangerouslySetInnerHTML`), verified by Playwright `<img onerror>` and `<script>` tests.
13. **How are redacted screenshots permanently scrubbed?** `renderSanitizedImageBlob()` draws decoded pixels onto a fresh HTML5 `<canvas>`, paints solid opaque `#111111` rectangles over masked regions, and encodes a brand-new raster blob (stripping EXIF/XMP/original bytes).
14. **Why warn about pixelation?** Coarse pixelation can sometimes be partially reversed with modern de-blurring; `Opaque mask (secure)` is the default.
15. **What if an AI finding becomes outdated after editing?** `markMessageAIFindingsStale()` marks AI findings on the edited message as `STALE` immediately.
16. **How did you test local LLM inference?** Live against `xollama 0.40.22-xollama.1` (`http://127.0.0.1:22434`) running `phi4-mini:latest` on CPU fallback (`OLLAMA_VULKAN=false`), because Vulkan probe hit `signal 11` on Intel Arc B390.
17. **What are the real limits of `phi4-mini:latest`?** On our 4-entity contextual probe it found 1/4 entities (`Priya Deshmukh`) accurately with zero hallucination, showing why human review remains mandatory.
18. **How do you verify offline PWA support?** Playwright waits for `navigator.serviceWorker.controller`, sets `context.setOffline(true)`, reloads, loads the synthetic demo, and verifies full Web Worker analysis succeeds.
19. **How can contributors reproduce all checks?** `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e`.
20. **What did you contribute as the human engineer?** Architecture decisions, privacy boundaries, hardware/CSP debugging, live verification, manual transcript review, `CAA.md` legal acceptance, GitHub Pages deployment, and demo video recording.
