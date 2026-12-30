# RepoAtlas status

Work in progress · 2026-12-30. Self-assessment, not an independent AOSSIE review.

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

## Verified runs

- The live app and shared Google Drive viewer returned HTTP 200 without sign-in. The viewer identified `Repoatlas.mp4`. This checks link access only.

- [GitHub Pages](https://manascodez.github.io/Aossie-Incubator-ProgressiveWebApps/) returned HTTP 200. Chromium opened Pocket Notes, navigated into Configuration and back at 1360 and 390 pixels, opened the AI panel, saved locally and restored the workspace after an offline reload.

- The Pages build and test run with `BASE_PATH=/Aossie-Incubator-ProgressiveWebApps` and the deployed `SITE_URL` passed 55 Vitest tests and 32 Playwright tests. Svelte diagnostics reported no errors or warnings.
- V8 measured 96.04% lines, 95.62% statements, 94.37% branches and 95.73% functions for the TypeScript core. The unit command enforces 90% for each metric. This excludes Svelte UI files.
- The separate live browser suite passed four tests covering GitHub (including Shudh-India and Commerce) and loopback Ollama. The WebLLM test passed online and offline. See docs/evaluation.md for the model and device.
