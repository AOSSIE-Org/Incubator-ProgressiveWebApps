# AOSSIE Incubator Compliance Checklist — `scrub-room`

Checked against [`AOSSIE-Org/Incubator-ProgressiveWebApps/README.md`](https://github.com/AOSSIE-Org/Incubator-ProgressiveWebApps) on `2026-12-23`.

| Requirement | Type | Status | Notes |
|---|---|---|---|
| Lowercase kebab-case folder (`projects/Rishto07/scrub-room/`) | Required | **DONE** | Renamed from `ScrubRoom` in Phase 05 |
| Nothing modified outside `projects/Rishto07/scrub-room/` | Required | **DONE** | `git status --short` shows only `?? projects/Rishto07/` |
| Project-specific `AGENTS.md` | Required | **DONE** | Present & current |
| `README.md` with stack justification, features, run commands | Required | **DONE** | React justification documented |
| Desktop & mobile screenshots in project folder | Required | **DONE** | `screenshots/desktop-*.png`, `screenshots/mobile-*.png` |
| GPL-3.0 licensing & `CREDITS.md` | Required | **DONE** | `package.json` + `CREDITS.md` |
| No secrets, no `node_modules`, no `dist/`, no large binaries | Required | **DONE** | Protected by `.gitignore`; models/OCR are lazy-fetched |
| Local-first, offline-capable PWA, GitHub Pages static build | Required | **DONE** | `base: './'`, `manifest.webmanifest`, precached `sw.js` |
| Browser + Local + Cloud BYOK AI options | Required (Idea I1) | **DONE** | All 3 implemented; xOllama `phi4-mini` live-verified |
| **Signed `CAA.md`** | **Required** | **PENDING (Human)** | Must be signed manually by `Rishto07` |
| **Exported & scrubbed `prompts/0001-prompt.md`...** | **Required** | **PENDING (Human)** | See [TRANSCRIPT_AUDIT.md](TRANSCRIPT_AUDIT.md) — zero fabricated history |
| **Demo video (install + offline + AI + screenshots)** | **Required** | **PENDING (Human)** | See [DEMO_RECORDING_GUIDE.md](DEMO_RECORDING_GUIDE.md) |
| **Live GitHub Pages deployment URL** | **Recommended** | **PENDING (Human)** | See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) |
| Public Discord announcement after opening PR | Required | **PENDING (Human)** | Announce on AOSSIE Discord (`#announcements` / relevant channel) |
