<!-- Organization & Project Header following AOSSIE Template-Repo -->
<div align="center">
  <img alt="CharityLens AU" src="static/logo.svg" width="110" />
  <h1>CharityLens AU</h1>
  <p><strong>Offline-First Australian Not-for-Profit Eligibility, Compliance &amp; Grant Workspace</strong></p>
  <p>
    Built for <a href="https://aossie.org/">AOSSIE</a> ·
    <a href="https://github.com/AOSSIE-Org/Incubator-ProgressiveWebApps">Incubator-ProgressiveWebApps</a> ·
    <a href="https://dushyantrajotia.github.io/Incubator-ProgressiveWebApps/">Live Demo (GitHub Pages)</a> ·
    Licensed under GPL v3
  </p>
</div>

---

## Overview

Australia has roughly 60,000 registered charities in the ACNC Register, most of them small, volunteer-run community groups with no paid compliance or grant officer. Generic AI chatbots hallucinate Australian charity thresholds and leak private organisational records to third-party servers.

**CharityLens AU** is a 100% client-side, installable Progressive Web App (PWA) combining three AOSSIE GSoC 2027 incubating themes (**I4** Australian Not-for-Profits, **I3** Australian Government Open Data, and **I1** LLM-Powered Web App):

- **Verified ABN Checksum & Local Charity Lookup:** Validates 11-digit Australian Business Numbers (ATO mod-89 checksum), searches a bundled offline sample snapshot immediately, and imports the full official ACNC `datadotgov_main.csv` (~60,000 charities) directly into browser `IndexedDB` with zero backend servers.
- **ABS SEIFA LGA Socio-Economic Context:** Pairs charity postcodes/LGAs with ABS SEIFA 2021 IRSD/IRSAD deciles (plus CSV import support) for evidence-backed community needs framing.
- **Deterministic ACNC Compliance & Governance Checklist:** Tailors Annual Information Statement (AIS) and financial-reporting obligations by current ACNC charity size thresholds (Small `< $500k`, Medium `$500k–$3M`, Large `>= $3M`), tracks the 6 ACNC Governance Standards + External Conduct Standards, and exports print-ready PDFs.
- **Offline Volunteer, Donation & Grant Acquittal Ledger:** Stores volunteer hours, donations/receipts, and grant budget-vs-actual acquittals locally in `IndexedDB` with portable **JSON backup/restore**, **CSV export**, and **Print-to-PDF** output.
- **3-Provider Grounded AI Studio (`I1`):** Lets volunteers choose between an **in-browser WebGPU model (WebLLM)**, **local Ollama**, or **Cloud BYOK** (OpenAI-compatible, Google Gemini, Anthropic). Prompts inject local profile, SEIFA, and ledger totals and instruct the model to insert `[VERIFY: ...]` tags when facts are missing. Because prompts may include unverified user-entered profiles or notes and model output is displayed without automated compliance checking, volunteers should review all drafts before submitting.

---

## Tech Stack

- **TypeScript + Svelte 5 + SvelteKit** (`@sveltejs/adapter-static`, fully prerendered static output for GitHub Pages)
- **Tailwind CSS v4** + `@media print` audit/acquittal styling
- **PWA & Local-First Persistence:** SvelteKit Service Worker (`src/service-worker.ts`), Web App Manifest (`static/manifest.webmanifest`), `IndexedDB`, and `localStorage`
- **Testing & Quality:** Vitest, `svelte-check`, ESLint, Prettier

---

## Getting Started

```bash
cd projects/dushyantrajotia/charity-lens-au
npm install
npm run dev
```

Run tests, static type checks, linting, and production static build:

```bash
npm test
npm run check
npm run lint
npm run build
```

The static site builds into `build/` and runs offline once cached by the service worker.

---

## Screenshots &amp; Demo Video

### Desktop (1280×800)

| Lookup &amp; ABS SEIFA Context                              | Ledger &amp; Grant Acquittals                                 | Grounded AI Draft Studio                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------- |
| ![Desktop Lookup](docs/screenshots/desktop-home-lookup.png) | ![Desktop Ledger](docs/screenshots/desktop-ledger-grants.png) | ![Desktop AI Draft](docs/screenshots/desktop-ai-draft-studio.png) |

### Mobile (390×844)

<img src="docs/screenshots/mobile-home-lookup.png" alt="Mobile Lookup View" width="300" />

### Demo Video &amp; Live PWA

- **Demo Video (YouTube):** [Watch CharityLens AU 1080p Walkthrough (Install, Offline &amp; Features)](https://youtu.be/ri3p0xt8IvY)
- **Live PWA (GitHub Pages):** [https://dushyantrajotia.github.io/Incubator-ProgressiveWebApps/](https://dushyantrajotia.github.io/Incubator-ProgressiveWebApps/)

---

## Attributions & Non-Endorsement

- See [`CREDITS.md`](./CREDITS.md) for dataset licenses (ACNC CC BY 3.0 AU, ABS SEIFA CC BY 4.0) and open-source package credits.
- CharityLens AU is an independent open-source project and is **not** affiliated with, endorsed by, or officially representing the ACNC, ABS, or any Australian government body.
