# Response 0004 — Core CharityLens AU Static PWA Implementation

## What Was Built

Inside `projects/dushyantrajotia/charity-lens-au/`:

1. **PWA & Static Site Shell:**
   - SvelteKit (`@sveltejs/adapter-static`) + Svelte 5 runes + TypeScript + Tailwind CSS v4.
   - Web App Manifest (`static/manifest.webmanifest`), custom vector logo/favicon (`static/logo.svg`, `static/favicon.svg`), SEO metadata in `src/app.html`, and SvelteKit 3 Service Worker (`src/service-worker/index.ts`) precaching immutable, static, and prerendered assets.
   - Offline/Online indicator, `beforeinstallprompt` PWA Install button, Share button, Support AOSSIE button, Privacy Policy (`/privacy`), Terms of Use (`/terms`), and About/Credits (`/about`).

2. **Australian Open Data & Domain Modules (`src/lib/au/`):**
   - `abn.ts`: ATO 11-digit ABN weighted mod-89 checksum validator and formatter.
   - `csv-importer.ts`: RFC-4180 CSV parser mapping ACNC `datadotgov_main.csv` / `publicdata.au` headers into `CharityRecord[]`.
   - `seifa.ts`: ABS SEIFA 2021 LGA CSV parser and postcode/LGA matcher (`IRSD` & `IRSAD` deciles).
   - `compliance.ts`: Deterministic ACNC size-tiered compliance checklist (Small `< $500k`, Medium `$500k–$3M`, Large `>= $3M`), 6 Governance Standards, state fundraising reminder, and External Conduct Standards toggle.
   - `seed-data.ts`: Lightweight offline sample snapshot (< 150 KB, valid-checksum ABNs, zero charity trademarks).

3. **Local-First Persistence & 3-Provider AI Studio:**
   - `src/lib/storage/db.ts`: IndexedDB persistence for charities, SEIFA LGAs, compliance evidence notes, volunteer hours, donations, and grant acquittals, with JSON workspace backup/restore and CSV export.
   - `src/lib/ai/client.ts` & `src/lib/ai/prompts.ts`: Grounded prompt builder (`[VERIFY: ...]` guardrails) supporting In-Browser WebLLM (WebGPU), Local Ollama, and Cloud BYOK (OpenAI-compatible, Gemini, Anthropic).
