# RepoAtlas status

Work in progress · 2026-12-28. Self-assessment, not an independent AOSSIE review.

| Check | Evidence |
| --- | --- |
| Static app | SvelteKit strict check, production preview and subpath checks |
| Core | Vitest fixtures, graph regressions and worker tests. Coverage scope is src/lib/**/*.ts |
| Browser | Chromium workflows, desktop and mobile screenshot assertions, axe on selected screens and offline reload |
| Integrations | Live GitHub, Ollama and WebLLM. Gemini transport tested with mocks only |
| Community | README, AI history, credits, branding and unsigned CAA included |
| Outstanding | Contributor agreement decision, demo video, authorized deployment, independent review, additional browsers and human evaluation |

See [evaluation](docs/evaluation.md) and [limitations](docs/limitations.md). No maintainer approval, official project graduation or production certification is claimed.

## Verified runs

- Final Pages-style build and test run with BASE_PATH=/repo-atlas and a synthetic SITE_URL passed 49 Vitest tests and 28 Playwright tests. Svelte diagnostics reported no errors or warnings.
- V8 measured 96.15% lines, 95.69% statements, 94.75% branches and 95.65% functions for the TypeScript core. The unit command enforces 90% for each metric. This excludes Svelte UI files.
- The separate live browser suite passed four tests covering GitHub (including Shudh-India and Commerce) and loopback Ollama. The WebLLM test passed online and offline. See docs/evaluation.md for the model and device.
