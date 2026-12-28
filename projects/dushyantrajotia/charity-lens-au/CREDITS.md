# Third-Party Credits & Attributions

CharityLens AU is licensed under the GNU General Public License v3.0 (see the repository root `LICENSE` and `CAA.md`).

All third-party datasets, open-source packages, and fonts used by this project are listed below with their sources and licenses.

## Open Government Datasets (Australia)

1. **ACNC Registered Charities Dataset**
   - **Author / Publisher:** Australian Charities and Not-for-profits Commission (ACNC), via [data.gov.au](https://data.gov.au/data/dataset/b050b242-4487-4306-abf5-07ca073e5594)
   - **License:** Creative Commons Attribution 3.0 Australia (CC BY 3.0 AU)
   - **Notes:** CharityLens AU is an independent open-source project and is not endorsed by, affiliated with, or officially representing the ACNC or the Australian Government.

2. **ABS Socio-Economic Indexes for Areas (SEIFA) 2021 — Local Government Areas (LGA)**
   - **Author / Publisher:** Australian Bureau of Statistics (ABS), [abs.gov.au](https://www.abs.gov.au/)
   - **License:** Creative Commons Attribution 4.0 International (CC BY 4.0)
   - **Notes:** Used to provide area-level socio-economic decile context (IRSD / IRSAD) for community grant framing. Not endorsed by the ABS.

## Software Libraries & Tooling

Runtime dependencies are installed via `npm` from `package.json` (not committed to this repository):

- **Svelte & SvelteKit (`svelte`, `@sveltejs/kit`, `@sveltejs/adapter-static`)** — MIT License
- **Vite & Vitest (`vite`, `vitest`)** — MIT License
- **TypeScript (`typescript`)** — Apache-2.0 License
- **Lucide Icons (`lucide-svelte` or inline custom SVGs)** — ISC / project-authored SVG assets
- **Optional In-Browser AI (`@mlc-ai/web-llm`)** — Apache-2.0 License (downloaded dynamically on user opt-in only; no model weights committed to this repository)
