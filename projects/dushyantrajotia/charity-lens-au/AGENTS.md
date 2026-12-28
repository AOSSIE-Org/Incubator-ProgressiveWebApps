# AGENTS.md — CharityLens AU

Project-specific instructions for AI coding agents working on `projects/dushyantrajotia/charity-lens-au/`.

## What This Project Is

**CharityLens AU** is an offline-first Progressive Web App (PWA) built for AOSSIE’s `Incubator-ProgressiveWebApps` (combining GSoC 2027 ideas `I4` Australian Not-for-Profits, `I3` Australian Government Open Data, and `I1` LLM-powered web apps).

## Tech Stack

- **Framework:** SvelteKit + Svelte 5 (runes) + TypeScript
- **Static Output:** `@sveltejs/adapter-static` (GitHub Pages compatible; no server, no SSR, no API routes)
- **Styling:** Tailwind CSS v4 + print stylesheet (`@media print`)
- **Offline & Storage:** Built-in SvelteKit Service Worker (`src/service-worker.ts`), Web App Manifest (`static/manifest.webmanifest`), browser `IndexedDB` + `localStorage`
- **Tests & Quality:** Vitest (`npm test`), `svelte-check` (`npm run check`), ESLint + Prettier (`npm run lint`)

## Commands (run inside this project folder)

```bash
npm install
npm run dev
npm test
npm run check
npm run lint
npm run build
```

## Architecture & Rules

- **Strictly client-side:** Never introduce backend servers, API routes, or telemetry.
- **No large binaries or secrets in git:** Do not commit the full 15 MB ACNC `datadotgov_main.csv` or API keys. Keep only the lightweight sample snapshot in `src/lib/au/seed-data.ts` and let users import full CSVs locally into IndexedDB.
- **No government or third-party charity logos/trademarks:** Maintain CC BY 3.0 AU (ACNC) and CC BY 4.0 (ABS) attributions and non-endorsement notices in `CREDITS.md`, `/about`, and `/terms`.
- **Keep `prompts/` sequential:** Log every prompt and response in `prompts/000N-prompt.md` and `prompts/000N-response.md` without renumbering existing entries.
- **Scope:** Never modify files outside `projects/dushyantrajotia/charity-lens-au/`.
