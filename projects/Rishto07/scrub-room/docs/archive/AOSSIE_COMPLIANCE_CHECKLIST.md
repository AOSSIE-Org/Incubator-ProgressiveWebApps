# AOSSIE Incubator Compliance Checklist — `scrub-room`

Updated `2027-01-01` against [`AOSSIE-Org/Incubator-ProgressiveWebApps/README.md`](https://github.com/AOSSIE-Org/Incubator-ProgressiveWebApps) and `AGENTS.md`.

| Requirement | Type | Status | Notes |
|---|---|---|---|
| Lowercase kebab-case folder (`projects/Rishto07/scrub-room/`) | Required | **DONE** | Strictly confined inside `projects/Rishto07/scrub-room/` |
| Project-specific `AGENTS.md` | Required | **DONE** | Present & current |
| `README.md` with stack justification, features, run commands, screenshots & video link | Required | **DONE** | Embedded screenshots + PR #1 demo video link added |
| Desktop & mobile screenshots in project folder | Required | **DONE** | `screenshots/desktop-*.png`, `screenshots/mobile-*.png` |
| GPL-3.0 licensing & `CREDITS.md` | Required | **DONE** | `package.json` + `CREDITS.md` |
| No secrets, no `node_modules`, no `dist/`, no large binaries | Required | **DONE** | Protected by `.gitignore`; models/OCR are lazy-fetched |
| Local-first, offline-capable PWA, GitHub Pages static build | Required | **DONE** | `base: './'`, `manifest.webmanifest`, precached `sw.js`, PNG icons |
| Browser + Local + Cloud BYOK AI options | Required (Idea I1) | **DONE** | Rules, Browser NER, Browser LLM, Local Ollama, Cloud BYOK |
| **Signed `CAA.md`** | **Required** | **DONE** | Signed by `Rishto07` on `2026-12-23` |
| **Exported & scrubbed `prompts/0001-prompt.md`...** | **Required** | **DONE** | 39 redacted files + `prompts/README.md` index |
| **Demo video (25s showing app flow)** | **Required** | **DONE** | Attached on PR #1 (`https://github.com/AOSSIE-Org/Incubator-ProgressiveWebApps/pull/1`) |
| **Live GitHub Pages deployment URL** | **Recommended** | **DONE** | `https://rishto07.github.io/scrub-room/` |
| `ProjectStatus.md` & `brand/Brand.md` & AOSSIE footer logo | Required (Dec 24 `AGENTS.md`) | **DONE** | Added in project root, `brand/`, and `src/components/Footer.tsx` |
| Critical CVE fix (`tinypool >= 2.1.2`) | Security | **DONE** | Overridden in `package.json` / `package-lock.json` |
| Independent human peer audit (`audit/`) | Recommended / Dec 24 `AGENTS.md` | **PENDING (Human)** | Requires independent reviewer |
| Public Discord announcement after updating PR | Required | **PENDING (Human)** | Announce on AOSSIE Discord (Gitcord linked) |
