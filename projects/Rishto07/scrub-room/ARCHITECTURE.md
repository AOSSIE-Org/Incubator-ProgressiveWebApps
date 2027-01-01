# Architecture — ScrubRoom

## High-Level Data Flow
```text
ImportView (.txt/.md/.json/paste)
        │
        ▼
importer.ts (untrusted-data parsing, 5 MB limit)
        │
        ▼
detection.worker.ts → detectors.ts (deterministic rules, overlap resolution)
        │
        ▼
App.tsx + HighlightEditor.tsx (human review, undo/redo, manual redactions)
        │
        ▼
pseudonymizer.ts (in-memory session tokens, reverse map never exported)
        │
        ▼
exporter.ts (AOSSIE prompts/NNNN-role.md ZIP via fflate + re-import verify)
```

## Module Responsibilities
- `src/core/types.ts` — shared strict TS types and category metadata (`CATEGORY_META`).
- `src/core/detectors.ts` — modular rule catalog, validation helpers (`isValidIpv4`, `isValidIndianPhone`, placeholder filter), overlap resolution, UTF-16 offset tracking.
- `src/core/pseudonymizer.ts` — session-scoped consistent placeholder assignment (`[EMAIL_001]`, `[SECRET_001]`, etc.).
- `src/core/importer.ts` — Markdown heading, role prefix, JSON array, JSON `messages` object, and plain-text parsers with fence-awareness.
- `src/core/exporter.ts` — sequential AOSSIE file generation, role-sequence checks, residual scan, `fflate` ZIP creation and `unzipSync` verification.
- `src/core/storage.ts` — opt-in IndexedDB wrapper + full database deletion.
- `src/core/aiProvider.ts` — clean Phase 05 interfaces (`browser-local`, `ollama-local`, `cloud-byok`) with zero active calls or fake UI controls in Phase 04.
- `vite.config.ts` — build-time plugin injecting exact hashed `dist/assets/*` filenames into `dist/sw.js`.
