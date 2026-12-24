# AGENTS.md — ScrubRoom

## Project Summary
Local-first static PWA (React 19, strict TypeScript, Vite, Tailwind CSS v4, `fflate`) for redacting sensitive values from AI development conversations and exporting AOSSIE-compatible `prompts/` ZIP archives.

## Commands
- `npm install` — install dependencies
- `npm run dev` — start Vite dev server
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — `eslint .`
- `npm test` — Vitest unit, integration, and synthetic benchmark tests
- `npm run build` — production static build into `dist/` (also injects precached asset URLs into `dist/sw.js`)
- `npm run test:e2e` — Playwright tests (desktop + mobile Chromium, axe-core, XSS, offline SW)
- `npm run benchmark:v2` — 40-case dev vs held-out Benchmark V2 suite

## Structure
- `src/core/` — pure TypeScript logic (detectors, pseudonymiser, importer, exporter, storage, future AI interfaces)
- `src/workers/detection.worker.ts` — off-main-thread detection worker
- `src/components/` — `ImportView`, `HighlightEditor`, `ExportModal`, `PrivacyModal`
- `src/App.tsx` — main workspace shell, undo/redo, shortcuts, responsive layout
- `public/sw.js` — app-shell-only service worker (NEVER cache user documents)
- `e2e/scrubroom.spec.ts` — Playwright end-to-end, accessibility, XSS, and offline tests

## Rules Agents Must Not Break
1. Never add telemetry, analytics, third-party fonts, or automatic cloud requests.
2. Never use `dangerouslySetInnerHTML` or execute imported content.
3. Never log raw secret/finding values to `console.*` or persist reverse pseudonym maps.
4. Keep `index.html` CSP strict and preserve `public/sw.js` app-shell-only caching.
5. Keep all tests synthetic — never commit real credentials, private chats, or tokens.
6. Run `typecheck`, `lint`, `test`, `build`, and `test:e2e` after meaningful changes.
