# Project Status

Against AOSSIE's [project requirements](https://github.com/AOSSIE-Org/Info/blob/main/ProjectRequirements.md).

- **Project:** repo-atlas
- **Status:** incubating
- **Types:** web
- **Last checked:** 2027-01-01

- **Commit checked** 7ae0ee85331acd2a2fea01865ad9c2a881fab4a8

## Scope and priorities

This 2027-01-01 self-assessment replaces the 2026-12-30 summary with an evidence table for each stage. RepoAtlas is a browser PWA consuming existing models. It distributes no trained model, native app, bot, server, library or blockchain product. Mature-only rows are excluded. Conditional requirements count as pending until confirmed.

1. **Start** — Publish the verified local build and check live metadata and platform previews. Confirm social links and the project Discord destination.
2. **Release** — Arrange peer and security reviews, document remediation, expand coverage, centralise adjustable limits and resolve the two AOSSIE button requirements.
3. **Launch** — Coordinate outreach and publication with the community after release. Collect links for each activity.

A clean archive of the commit passed npm ci and npm test with the GitHub Pages base path and SITE_URL on Node 26. Svelte reported zero errors and warnings, 55 Vitest and 32 Chromium tests passed, including desktop, mobile, axe and offline checks. Core coverage was 96.04% lines, 94.37% branches, 95.62% statements and 95.73% functions. The live homepage and example graph were checked separately. Earlier provider runs are historical evidence.

## Start

| ID | Requirement | Status | Evidence |
|----|-------------|--------|----------|
| BRAND-01 | The project has a logo in SVG format. | Met | brand/logo.svg draws the three-node mark using paths and circles in a 48-unit viewBox. |
| BRAND-02 | The project has favicons and icons. | Met | scripts/icons.mjs generates the SVG copy and PNGs. Verified static/16.png, 32, 180, 192 and 512 dimensions and manifest entries. |
| BRAND-03 | The project has a color palette. | Met | brand/theme.css defines light and dark surface, text and accent colours. brand/colors.ts defines graph colours. |
| BRAND-04 | The project has a typography. | Met | brand/theme.css imports bundled Inter Variable and sets the 14px base. Brand.md specifies monospace for source. |
| BRAND-05 | A `Brand.md` file describes all of the above. | Met | brand/Brand.md documents minimum logo size, clear space, icon generation, both palettes and type families. Add sizes and weights for more precise reuse. |
| BRAND-06 | All of the above are in a `brand` folder. | Met | brand/ holds logo.svg, Brand.md, theme.css, info.css and colors.ts. scripts/icons.mjs derives the static copies from this source. |
| REPO-01 | The README has no TODOs left. | Met | README.md has no TODO or template repository placeholders. |
| REPO-02 | The README has no broken links. | Not checked | The checker examined 58 targets. App, demo viewer and repository returned HTTP 200. LinkedIn, Discord and Telegram blocked or failed automated checks. Verify those destinations manually before closing. |
| REPO-03 | The README shows the project's logo. | Met | README.md lines 3–4 display the verified brand/logo.svg alongside AOSSIE. |
| REPO-04 | The README explains how to build, run and test the project. | Met | README.md sections Getting Started and Testing describe install, dev, build, preview and npm test. Clean install and production suite passed. |
| REPO-05 | The README links to the project's own Discord channel, if it has one, and not only to our server. | Needs a person | README.md links to the server. Ask AOSSIE admins whether RepoAtlas has a channel. Link it if available, otherwise state that the server is the contact point. |
| REPO-06 | `AGENTS.md` has meaningful instructions, specific to the project. | Met | AGENTS.md documents commands, worker boundaries, graph invariants, citation checks and storage rules. |
| TEST-01 | A testing framework is configured. | Met | vitest.config.ts and playwright.config.ts select real test suites. package.json runs both via npm test. |
| TEST-02 | At least one test exists. | Met | tests/parser.test.ts exercises corrupt input, alias resolution and cycles using explicit expected results. |
| WEB-01 | The favicon is set and renders correctly. | Met | src/app.html declares logo.svg. Chromium decoded the deployed icon and rendered 115 nontransparent pixels at 16×16. The skill also recommends an ICO fallback. |
| WEB-02 | All metadata and SEO content is filled in correctly. | Not met | Local production build passed tests/metadata.test.mjs with canonical URLs, unique titles, descriptions, icons and theme metadata on all four pages plus homepage WebApplication JSON-LD. Chromium verified headings and links at 390 and 1360 px. Live homepage still lacks a canonical URL. Deploy and verify per docs/deployment.md. |
| WEB-03 | The title, description and logo show correctly when the URL is shared on Discord, X, LinkedIn and similar. | Not met | Local static HTML passed Open Graph and Twitter card checks on four pages. Visually inspected the 1200×630 Pocket Notes graphic. Live project-check still reports missing og:image. Verify the deployed asset and Discord, X and LinkedIn previews after publication. |
| WEB-04 | The footer has AOSSIE's logo. | Met | src/lib/Welcome.svelte links the footer logo to AOSSIE. Chromium decoded the live SVG at 22px displayed height. Increase to 24px to match the skill’s guidance. |

## Release

| ID | Requirement | Status | Evidence |
|----|-------------|--------|----------|
| CODE-01 | Values that someone may want to change are named and kept in configuration, and there are no unexplained literals. | Not met | Move adjustable limits from graph.ts (12 neighbours) and retrieval.ts (700-character query and 400-character lines) into named configuration. Review provider endpoints in providers.ts. |
| CODE-02 | Building and running the project gives no warnings. | Met | Clean npm ci and npm test produced no warnings. Chromium logged no warnings or errors opening the live homepage and example graph. Scope limited to exercised flows. |
| TEST-04 | Unit tests and property tests cover more than 90% of the code. | Not met | vitest.config.ts includes only src/lib/**/*.ts. Current core coverage exceeds 90%, but Svelte and other authored code lack measured coverage. Include authored code, add property tests for graph and workspace invariants and enforce over 90% lines and branches. |
| TEST-05 | The tests are neither trivial nor tautological: they fail when the code is wrong. | Met | Reviewed explicit parser outputs, invalid citation rejection in tests/ai.test.ts, import limits in integration.test.ts and offline persistence in app.spec.ts. Assertions cover failures and observable behaviour beyond snapshots. |
| AUDIT-01 | At least one peer has used every feature, inspected the code and reported the findings. | Needs a person | A peer must exercise every feature, inspect the code and supply findings. No peer report was available. |
| AUDIT-02 | The peer's audit report and your remediation report are in an `audit` folder. | Not met | Add the peer report and a response documenting fixes and retests under audit/ after review. |
| SEC-01 | An AI security review was done with the [`security-review`](https://github.com/AOSSIE-Org/.skills/tree/main/plugins/contributor/skills/security-review) skill. | Not met | security-reviews/implementation-checks.md describes first-party checks and a handoff. Run the prescribed review and record scope and revision. |
| SEC-02 | Its findings were fixed or explained, with the [`security-remediation`](https://github.com/AOSSIE-Org/.skills/tree/main/plugins/contributor/skills/security-remediation) skill. | Not met | Follow up with the remediation skill and record each resolution or explanation with retest evidence. |
| SEC-03 | The review and the remediation report are published in a `security-reviews` folder. | Not met | Publish both reports in security-reviews/ after resolving sensitive findings. Only the implementation checklist exists. |
| WEB-10 | It has a [Social Share Button](https://github.com/AOSSIE-Org/SocialShareButton). | Not met | Welcome.svelte and +page.svelte implement native sharing with a clipboard fallback. Integrate the linked AOSSIE SocialShareButton or document accepted equivalence. |
| WEB-11 | It has a [Support Us Button](https://github.com/AOSSIE-Org/SupportUsButton), if the project's mentors agree. | Needs a person | Ask mentors whether to include SupportUsButton. Welcome.svelte currently links directly to Buy Me a Coffee. Record their decision and integrate the component if agreed. |

## Launch

| ID | Requirement | Status | Evidence |
|----|-------------|--------|----------|
| LAUNCH-01 | The project was shared with developers, clubs and organizations likely to use it. | Needs a person | Contributor to record outreach to likely users and links or dates. |
| LAUNCH-02 | X and LinkedIn followers were invited to try the project and to star, fork or watch its repo. | Needs a person | Contributor to link the invitation on each network. |
| LAUNCH-03 | At least one blog post for end users is published on the blog of a community member. | Needs a person | Author to provide the published user-facing article URL. |
| LAUNCH-04 | A video for end users is on AOSSIE's YouTube channel. | Needs a person | Coordinate publication with AOSSIE admins and record the YouTube URL. The Drive demo alone cannot verify publication. |
| LAUNCH-05 | The project was launched on Product Hunt. | Needs a person | Launch owner to supply the Product Hunt listing. |
| LAUNCH-06 | The project was posted on Hacker News. | Needs a person | Contributor to supply the Hacker News discussion URL. |
| LAUNCH-07 | The project was announced on BetaList. | Needs a person | Contributor to supply the BetaList announcement. |
| LAUNCH-08 | The project was shared in r/SideProject. | Needs a person | Contributor to supply the subreddit post URL. |
| LAUNCH-09 | The launch was announced on X. | Needs a person | Contributor to supply the X launch post. |
| LAUNCH-10 | The launch was announced on LinkedIn. | Needs a person | Contributor to supply the LinkedIn launch post. |
| LAUNCH-11 | Each announcement was shared on our Discord. | Needs a person | Contributor to link the Discord messages for each announcement. |

## Local metadata verification

Working tree based on 7ae0ee8, 2027-01-01. The Pages configuration in [deployment instructions](docs/deployment.md) passed npm test with 55 Vitest, 6 static metadata and 32 Chromium checks. The public deployment still serves the earlier build.

## Previous evidence · 2026-12-30

| Check | Evidence |
| --- | --- |
| Static app | SvelteKit strict check, production preview and subpath checks |
| Core | Vitest fixtures, graph regressions and worker tests. Coverage scope is src/lib/**/*.ts |
| Browser | Chromium workflows, desktop and mobile screenshot assertions, axe on selected screens and offline reload |
| Integrations | Live GitHub, Ollama and WebLLM. Gemini transport tested with mocks only |
| Community | README, AI history, credits, branding and contributor-managed CAA included |
| Safeguards | [First-party checks and independent review handoff](security-reviews/implementation-checks.md) |
| Demo | [Watch RepoAtlas on Google Drive](https://drive.google.com/file/d/1nETqAJH3xatUavVIJeFsklPAFtGYs1iQ/view?usp=sharing) |
| Outstanding | Final video compliance check, independent review, additional browsers and human evaluation |

See [evaluation](docs/evaluation.md) and [limitations](docs/limitations.md). No maintainer approval, official project graduation or production certification is claimed.

### Previously recorded runs

- The live app and shared Google Drive viewer returned HTTP 200 without sign-in. The viewer identified `Repoatlas.mp4`. This checks link access only.

- [GitHub Pages](https://manascodez.github.io/Aossie-Incubator-ProgressiveWebApps/) returned HTTP 200. Chromium opened Pocket Notes, navigated into Configuration and back at 1360 and 390 pixels, opened the AI panel, saved locally and restored the workspace after an offline reload.

- The Pages build and test run with `BASE_PATH=/Aossie-Incubator-ProgressiveWebApps` and the deployed `SITE_URL` passed 55 Vitest tests and 32 Playwright tests. Svelte diagnostics reported no errors or warnings.
- V8 measured 96.04% lines, 95.62% statements, 94.37% branches and 95.73% functions for the TypeScript core. The unit command enforces 90% for each metric. This excludes Svelte UI files.
- The separate live browser suite passed four tests covering GitHub (including Shudh-India and Commerce) and loopback Ollama. The WebLLM test passed online and offline. See docs/evaluation.md for the model and device.
