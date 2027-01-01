# Threat Model Review — ScrubRoom (`60d518c`)

## Assets Protected
- Unredacted imported transcripts (API keys, tokens, private keys, emails, phones, IDs, local paths).
- Screenshots containing sensitive terminal/UI text and embedded image metadata (PNG `tEXt`, JPEG EXIF/XMP).
- Opt-in user-supplied Cloud BYOK API keys (OpenAI / Gemini) held in browser RAM.
- Exported `prompts/NNNN-(prompt|response|system|message).md` archives (integrity & no reverse-map leakage).

## Trust Boundaries
1. **Untrusted input → Browser DOM/Worker:** Imported `.txt`/`.md`/`.json` transcripts and screenshots are untrusted data.
2. **Browser RAM → Local IndexedDB (`scrubroom-optin-v1`):** Crossing this boundary writes **plaintext** to the browser profile (disabled by default; explicit opt-in only).
3. **Browser → Localhost (`127.0.0.1`/`localhost` ports `11434`, `22434`):** Optional Ollama daemon.
4. **Browser → External CDNs (GET code/weights):** `cdn.jsdelivr.net`, `huggingface.co` / `*.hf.co`, `tessdata.projectnaptha.com` — triggered only when user activates OCR or Browser AI.
5. **Browser → Cloud BYOK APIs (POST user content):** `api.openai.com`, `generativelanguage.googleapis.com` — triggered only after explicit per-request payload consent (`userConfirmedPayload === true`).

## Threat & Residual Risk Matrix

| Threat | Primary Control | Evidence | Residual Risk / Honest Limit |
|---|---|---|---|
| **XSS / DOM injection** | React text nodes only (no `dangerouslySetInnerHTML`); allowlist CSP | `src/components/HighlightEditor.tsx`, `index.html:8`, `e2e/scrubroom.spec.ts:111` | `'unsafe-inline'` allowed for `style-src`; `frame-ancestors` cannot be enforced via `<meta>` on GitHub Pages |
| **Unintended outbound network requests** | Zero automatic requests on default load; localhost guard on Ollama; explicit consent gate on BYOK | `src/core/providers/ollamaProvider.ts:19`, `cloudProvider.ts:62`, `e2e/scrubroom.spec.ts:5` | **Optional user-triggered features DO make network requests**; CDN compromise during lazy load is an inherent supply-chain risk |
| **Orphaned plaintext IndexedDB data** | Off by default; redundant `findings[].value` stripped; `writeEpoch` + `opQueue` serialize writes/deletes; explicit `deleted`/`blocked`/`error` outcomes | `src/core/storage.ts`, `src/App.tsx`, `e2e/privacy-regression.spec.ts` | Plaintext while enabled (no passphrase encryption). `onblocked` resolves `opQueue` early while native `deleteDatabase()` stays pending until blocking tabs close |
| **Incomplete detection / silent export leak** | 22+ deterministic rules + `residualMatchCount` (high) & `residualMediumCount` (medium) warnings + export allowlist | `src/core/detectors.ts`, `src/core/exporter.ts:64-105`, `src/core/exporter_residual.test.ts` | `BENCHMARK_V3` held-out recall including OCR noise & contextual PII is `0.556`; regex cannot guarantee complete anonymisation |
| **Screenshot metadata / reversible masking** | Fresh Canvas re-encode + opaque `#111111` pixel fill by default | `src/core/vision/imageSanitizer.ts`, `e2e/privacy-regression.spec.ts:132` | Optional pixelation mode is weaker than opaque fill (warned in UI); only PNG `tEXt` stripping has a real-browser automated test (JPEG/WebP EXIF untested automatically) |
| **Prompt injection / hallucinated AI output** | `<UNTRUSTED_TRANSCRIPT>` delimiters + exact substring validation | `src/core/aiProvider.ts` | Clever injections can cause false negatives in LLM suggestions; deterministic layer unaffected |
| **Malicious input sizes / ReDoS** | 5 MB text cap, 15 MB / 8192 px image cap, 250k chars/msg, 5k findings cap | `src/core/importer.ts`, `detectors.ts:10-11`, `imageSanitizer.ts:9-10` | Very large transcripts still consume browser RAM |
| **Service worker data leakage** | App-shell-only cache (`scrubroom-shell-v3`); same-origin GET only | `public/sw.js:1-66`, `vite.config.ts:20` | Browser HTTP cache semantics still apply |

## Key Assumptions Requiring Human Judgment
- Users run ScrubRoom on a trusted browser/OS profile without malicious extensions.
- Reviewers check whether the `cdn.jsdelivr.net` supply-chain surface in `index.html:8` is acceptable for an opt-in OCR/AI web app.
- Reviewers verify whether `onblocked` early promise resolution in `src/core/storage.ts:189-195` requires follow-up hardening (`pendingDeletePromise`).
