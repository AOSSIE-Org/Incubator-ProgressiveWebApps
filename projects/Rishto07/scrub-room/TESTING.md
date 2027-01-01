# Testing Strategy & Results — ScrubRoom

## Suites
1. **Unit & Integration (`npm test` / Vitest)**
   - `src/core/detectors.test.ts` — positive/negative cases, Indian phones, IPv4/version-string guard, Unicode offsets, overlap resolution, size truncation, pseudonym consistency, Markdown code-block preservation.
   - `src/core/importer_exporter.test.ts` — Markdown code-fence awareness, JSON formats, malformed/empty error handling, XSS literal preservation, sequential AOSSIE ZIP generation, `unzipSync` integrity verification, secret-absence checks.
   - `src/core/benchmark.test.ts` — original 18-case synthetic evaluation dataset measuring precision, recall, and F1 per category.
2. **End-to-End, Accessibility, Security & Offline (`npm run test:e2e` / Playwright)**
   - Desktop Chromium (`1280×800`) + Mobile Chromium (`Pixel 7`).
   - Full workflow: load synthetic demo → analyze via Web Worker → review → sanitised preview → export modal verification.
   - `@axe-core/playwright` WCAG 2A/2AA check: **0 violations**.
   - Zero external network requests check: **0 external requests**.
   - XSS payload neutralization (`<img onerror>`, `<script>`): **0 dialogs triggered**.
   - Offline reload & redaction after Service Worker activation & `clients.claim()`: **PASS**.

## Latest Verified Results (2026-12-23)
- `npm run typecheck`: **EXIT 0**
- `npm run lint`: **EXIT 0**
- `npm test`: **15/15 PASSED** (`3 test files`, `1.60s`)
- `npm run build`: **EXIT 0** (`dist/` static bundle)
- `npm run test:e2e`: **6/6 PASSED** (`5.1s`)

## Synthetic Benchmark Output (18 cases)
Every category achieved `precision=1.0`, `recall=1.0`, `f1=1.0` on this initial small synthetic suite. **Limitation:** 18 hand-authored synthetic cases do **not** represent real-world recall or precision on noisy production logs — Phase 05 should expand this benchmark with adversarial and multilingual corpora.
