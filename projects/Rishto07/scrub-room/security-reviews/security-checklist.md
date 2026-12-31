# Human Security Review Checklist — ScrubRoom

Use this checklist alongside [`evidence-index.md`](evidence-index.md). Mark results in your copy of [`review-results-template.md`](review-results-template.md).

## 1. Local-First Privacy & Network Requests
- [ ] Does initial page load make **zero** outbound external requests?
- [ ] Do deterministic import, detect, review, redact, and ZIP export work with the browser offline?
- [ ] Do all external origins in `index.html:8` match `SECURITY.md` verbatim?
- [ ] Are optional user-triggered requests clearly distinguished from default behavior?

## 2. IndexedDB Persistence, Deletion & Concurrency
- [ ] Is IndexedDB persistence **off** by default?
- [ ] Are redundant `findings[].value` fields omitted from persisted records?
- [ ] Do legacy records containing `value` still load safely?
- [ ] Does disabling persistence delete `scrubroom-optin-v1` and remain absent after reload?
- [ ] Does clicking *Clear workspace* delete `scrubroom-optin-v1` and remain absent after reload?
- [ ] When another tab holds an open connection (`onblocked`), does the UI show an **honest warning** instead of claiming deletion succeeded?
- [ ] Can a stale asynchronous save (`capturedEpoch < writeEpoch`) recreate deleted data?
- [ ] Assess whether early `opQueue` release on `onblocked` (`src/core/storage.ts:189-195`) creates acceptable or unacceptable UX/lifecycle risk.

## 3. Sensitive Data Handling & Export Sanitization
- [ ] Are finding previews masked in UI (`abc••••xy`) without logging raw secrets to `console`?
- [ ] Are reverse pseudonym maps never exported or persisted?
- [ ] Does `buildAossieZipBytes()` strictly reject paths outside `/^prompts\/\d{4}-(prompt|response|system|message)\.md$/`?
- [ ] Do rejected/nested `high` **and** `medium` findings trigger clear export warnings (`ExportModal.tsx`)?
- [ ] Does manual selection alongside highlighted findings and Unicode/emoji redact the **exact** intended span?

## 4. Screenshot Privacy
- [ ] Does opaque masking permanently overwrite underlying pixels (not CSS overlay)?
- [ ] Is exported PNG free of injected `tEXt` metadata?
- [ ] Manually test JPEG/WebP EXIF stripping (automated test currently covers PNG `tEXt` only).
- [ ] Is pixelation mode clearly labeled as weaker than opaque masking?

## 5. External AI Integrations
- [ ] Does `OllamaProvider` reject non-localhost URLs?
- [ ] Is `http://127.0.0.1:11434` preserved (`upgrade-insecure-requests` absent from CSP)?
- [ ] Does `CloudByokProvider` throw `CONSENT_REQUIRED` without `userConfirmedPayload === true`?
- [ ] Are BYOK API keys held strictly in RAM (never persisted or exported)?

## 6. CSP, Hosting & Supply Chain
- [ ] Is `frame-ancestors` limitation on GitHub Pages clearly documented?
- [ ] Is `cdn.jsdelivr.net` in `script-src`/`worker-src` justified and acceptable without SRI?
- [ ] Check whether `style-src 'unsafe-inline'` introduces any practical risk.

## 7. PWA & Service Worker
- [ ] Do `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`, and `manifest.webmanifest` install cleanly?
- [ ] Does `public/sw.js` cache only same-origin static app-shell assets (never imported documents or cross-origin responses)?
- [ ] Are ML/OCR bundles honestly documented as excluded from initial precache?

## 8. Documentation Accuracy
- [ ] Do `SECURITY.md`, `THREAT_MODEL.md`, `PRIVACY.md`, `PrivacyModal.tsx`, and `README.md` agree with actual code?
- [ ] Are all claims of *"zero external requests"* properly scoped to default load?
- [ ] Are AI-assisted review docs honestly distinguished from a human peer audit?
