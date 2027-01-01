# Security Review — ScrubRoom (AI-Assisted Engineering Review)

- **Date:** 2026-12-31
- **Baseline Commit:** `a395bd9` (`projects/Rishto07/scrub-room/`)
- **Reviewer:** AI-assisted static/manual security review (requested by `Rishto07`). **Note:** This is **NOT** a human peer audit (`AUDIT-01` / `AUDIT-02` remain pending until an independent AOSSIE contributor tests the app and submits a report).

## Summary of Findings

| ID | Severity | Finding | Location |
|---|---|---|---|
| SR-SEC-01 | High (trust) | `SECURITY.md` claimed `script-src 'self'; connect-src 'self'` while `index.html:8` allowlists `cdn.jsdelivr.net`, `'wasm-unsafe-eval'`, `'unsafe-inline'`, and 13 `connect-src` origins | `SECURITY.md:5`, `index.html:8` |
| SR-SEC-02 | High (trust) | `PrivacyModal.tsx` stated *"zero cloud requests in this version"* even though opt-in `CloudByokProvider` ships | `src/components/PrivacyModal.tsx:73` |
| SR-SEC-03 | Medium (privacy) | Opt-in IndexedDB persisted raw `findings[].value` redundantly in plaintext, and disabling persistence or clicking *Clear workspace* left orphaned data on disk | `src/App.tsx:117-125, 207-230`, `src/core/storage.ts` |
| SR-SEC-04 | Medium (privacy) | Export residual scan flagged only `confidence === 'high'`, silently skipping rejected/nested `medium` findings (env secrets, PAN/SSN, phones) | `src/core/exporter.ts:62` |
| SR-SEC-05 | Medium (supply-chain) | `index.html:8` includes `https://cdn.jsdelivr.net` in `script-src`/`worker-src` for lazy OCR/AI workers; `frame-ancestors` cannot be enforced via `<meta>` on GitHub Pages | `index.html:8` |
| SR-SEC-06 | Low–Medium (verification) | No automated binary-level test verified Canvas re-encode strips PNG `tEXt` / JPEG `APP1` metadata; manual selection offset lacked emoji/adjacent-span E2E coverage | `src/core/vision/vision.test.ts`, `e2e/scrubroom.spec.ts` |
