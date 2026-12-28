# Response 0002 — AOSSIE Compliance Audit & Initial Scaffolding Plan

## Decisions Made

1. **Repository & Branch Hygiene:**
   - Created feature branch `feat/charity-lens-au` from `main` in `Incubator-ProgressiveWebApps`.
   - Scoped all changes strictly under `projects/dushyantrajotia/charity-lens-au/`.
   - Added `.gitignore`, `CREDITS.md`, and an unmodified copy of `CAA.md` (to be signed manually by `dushyantrajotia`).

2. **Data Architecture (Avoiding Repo Bloat & CORS Failures):**
   - Because the live ACNC CSV (`datadotgov_main.csv`) is ~15 MB and AOSSIE's incubator rules forbid committing large binaries, the app bundles a lightweight (<150 KB) curated offline seed dataset plus a Web Worker streaming CSV/JSON importer that indexes full official ACNC & SEIFA files locally in IndexedDB.

3. **Tech Stack:**
   - SvelteKit with `@sveltejs/adapter-static`, TypeScript, built-in SvelteKit Service Worker (`src/service-worker.ts`), Web App Manifest, IndexedDB persistence with JSON/CSV export & import, Vitest unit tests, and 3-provider AI adapter (In-Browser WebGPU / Ollama / Cloud BYOK).
