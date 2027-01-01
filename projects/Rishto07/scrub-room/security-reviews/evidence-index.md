# Evidence Index — ScrubRoom (`60d518c`)

Maps every major security/privacy claim to exact files, tests, and verified limitations. **Do not equate passing tests with complete security.**

| Claim | Source Implementation | Automated Test Evidence | Status / Limitation |
|---|---|---|---|
| **Zero automatic external requests on default load** | `index.html:8`, `public/sw.js:1-66` | `e2e/scrubroom.spec.ts:5` (`externalRequests === []`) | **Verified** for the tested flow: Import → Analyze → AI Panel open → Sanitised → Export Modal. Does **not** independently verify zero external requests for every Screenshots or Privacy Modal interaction. Optional user-triggered OCR/NER/Ollama/BYOK make outbound requests. |
| **CSP matches `SECURITY.md` verbatim** | `index.html:8`, `SECURITY.md` | `src/core/docs_sync.test.ts` | **Verified.** `upgrade-insecure-requests` intentionally omitted to preserve `http://127.0.0.1:11434` Ollama. |
| **No `dangerouslySetInnerHTML` / XSS neutralization** | `src/components/HighlightEditor.tsx` | `e2e/scrubroom.spec.ts:111` | **Verified** for tested payloads (`<img onerror>`, `<script>`). |
| **Opt-in IndexedDB omits raw `findings[].value`** | `src/core/storage.ts:53-58` | `src/core/storage.test.ts`, `e2e/privacy-regression.spec.ts:40` | **Verified** in unit & real browser. Messages remain **plaintext** while enabled. |
| **Legacy records with `findings[].value` load safely** | `src/core/storage.ts:60-78` | `src/core/storage.test.ts` | **Verified** via unit test; no real-browser legacy-seed E2E test yet. |
| **Disable persistence & Clear workspace delete DB** | `src/core/storage.ts:172-210`, `src/App.tsx:194-244` | `e2e/privacy-regression.spec.ts:40, 75` | **Verified** across reload in desktop & mobile Chromium. |
| **Blocked deletion shows honest warning** | `src/core/storage.ts:189-195`, `src/App.tsx:194-228` | `src/core/storage.test.ts`, `e2e/privacy-regression.spec.ts:96` | **Verified.** Known limitation: `onblocked` resolves `opQueue` early while native `deleteDatabase()` stays pending until blocking tab closes (two-page Chromium probe confirmed stale `T1` is never resurrected). |
| **Save-vs-delete race cannot resurrect stale `T1`** | `src/core/storage.ts:40-51, 115-143, 172-210` | `src/core/storage.test.ts` | **Verified** via delayed `fakeIndexedDb` mock; single-tab scoped. |
| **Residual `high` & `medium` export warnings** | `src/core/exporter.ts:30, 64-105`, `src/components/ExportModal.tsx:104-109` | `src/core/exporter_residual.test.ts` | **Verified.** High-confidence residual appears in warning bullets; summary badge currently shows `pending` and `residual medium`. |
| **Strict ZIP export allowlist** | `src/core/exporter.ts:117-125` | `src/core/importer_exporter.test.ts` | **Verified** (`/^prompts\/\d{4}-(prompt\|response\|system\|message)\.md$/`). |
| **Opaque pixel masking & PNG `tEXt` stripping** | `src/core/vision/imageSanitizer.ts:44-193` | `src/core/vision/vision.test.ts` (helper only) + `e2e/privacy-regression.spec.ts:132` (real browser PNG export) | **Verified** for PNG `tEXt` in Chromium. **Unverified** automatically for JPEG/WebP EXIF/XMP. |
| **Manual selection alongside highlights + emoji** | `src/components/HighlightEditor.tsx:100` | `e2e/scrubroom.spec.ts:142` | **Verified** in desktop & mobile Chromium. |
| **Ollama localhost-only enforcement** | `src/core/providers/ollamaProvider.ts:19` | `src/core/providers.test.ts` | **Verified** with mocked fetch; live Ollama daemon call not run in CI/audit. |
| **Cloud BYOK requires explicit per-request consent** | `src/core/providers/cloudProvider.ts:62` | `src/core/providers.test.ts` | **Verified** with mocked fetch. |
| **Offline Service Worker app-shell reload** | `public/sw.js:1-66`, `vite.config.ts:20` | `e2e/scrubroom.spec.ts:125` | **Verified** for core app shell; ML/OCR bundles are excluded from precache. |

## Minor Documentation Discrepancy Noted (Preserved Unedited)
- [`scrubroom_remediations.md`](scrubroom_remediations.md) row `SR-SEC-06` references `src/core/vision/vision.test.ts` for PNG `tEXt` metadata stripping. The jsdom unit test actually checks a pure byte-scanner helper only; real browser Canvas `tEXt` stripping is verified in `e2e/privacy-regression.spec.ts:132`.
- [`src/core/docs_sync.test.ts`](../src/core/docs_sync.test.ts) lines 32–34 use a source-text regex count for `clearAllLocalData()` (superseded behaviorally by `e2e/privacy-regression.spec.ts`).
