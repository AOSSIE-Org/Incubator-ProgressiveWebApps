# Security Remediations — ScrubRoom

- **Date:** 2026-12-31
- **Branch:** `fix/remediation-p0-p2` (local remediation off `a395bd9`)
- **Pairs with:** [`scrubroom-review.md`](scrubroom-review.md)

| ID | Status | Remediation Applied |
|---|---|---|
| SR-SEC-01 | **Fixed** | Updated `SECURITY.md` to quote `index.html:8` verbatim with a full table of external origins, triggers, and automatic vs user-triggered status. Noted why `upgrade-insecure-requests` is intentionally omitted (preserves `http://127.0.0.1:11434` Ollama). Added automated CSP doc-sync test (`src/core/docs_sync.test.ts`). |
| SR-SEC-02 | **Fixed** | Corrected `src/components/PrivacyModal.tsx` and `PRIVACY.md` to state zero automatic network requests on default load while transparently disclosing opt-in OCR, Browser AI, Ollama, and consent-gated Cloud BYOK. |
| SR-SEC-03 | **Fixed** | Updated `src/core/storage.ts` to omit redundant `findings[].value` on save while remaining backward-compatible with legacy records on load. Updated `src/App.tsx` so disabling persistence or clicking *Clear workspace* automatically deletes `scrubroom-optin-v1`. Added regression tests in `src/core/storage.test.ts`. |
| SR-SEC-04 | **Fixed** | Added `residualMediumCount` tracking and `RESIDUAL_MEDIUM_CONFIDENCE` export warning in `src/core/exporter.ts`, `src/core/types.ts`, and `src/components/ExportModal.tsx`. |
| SR-SEC-05 | **Accepted / Documented** | `cdn.jsdelivr.net` remains strictly for opt-in lazy OCR/AI workers so the core deterministic app shell stays zero-external-request. `frame-ancestors` limitation on GitHub Pages is documented in `SECURITY.md` and `THREAT_MODEL.md`. |
| SR-SEC-06 | **Fixed** | Added binary PNG `tEXt` metadata stripping helper/test in `src/core/vision/vision.test.ts` and manual selection offset + emoji regression test in `e2e/scrubroom.spec.ts`. |

*Note: Human peer audit (`AUDIT-01` / `AUDIT-02`) remains pending and is not claimed as completed.*
