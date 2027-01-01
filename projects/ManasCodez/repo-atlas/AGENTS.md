# RepoAtlas contributor guide

Work exclusively on ManasCodez’s RepoAtlas project. Follow the incubator rules. Never sign or edit CAA.md on behalf of a person. Keep prompt and response records separate and numbered under prompts/. Never record keys, private source, home paths or personal identifiers. Never publish without explicit authorization.

## Goal and commands

This is a local-first, static dependency explorer for HTML, CSS, JavaScript and TypeScript projects. From this folder run `npm ci`, `npx playwright install chromium`, then `npm run dev`. Use `npm test` for type checking, Vitest coverage, production build and Playwright. `npm run preview` serves build/. Run `npm run live` separately with GitHub and local Ollama access. `npm run webllm` downloads weights for a fresh browser profile. See docs/evaluation.md before running external tests. Use BASE_PATH and SITE_URL as described in docs/deployment.md.

## Structure and invariants

- vite.config.ts and kit.ts configure SvelteKit 3 and its static adapter. src/routes/+page.svelte coordinates imports, saves and dialogs. src/lib/ contains the UI and engine. brand/ owns tokens and assets. Run scripts/icons.mjs after logo edits. scripts/offline.mjs writes the production service worker from scripts/worker.template.
- import.ts filters paths and enforces limits. github.ts uses a commit-pinned tree. Discovery and selected file reads have independent abort lifetimes. Never execute imported source, templates, package scripts or configuration.
- parser.worker.ts calls analyze.ts. Graph is an array of FileNode records keyed by path. A → B means A depends on B. Edge path and 1-based inclusive line range refer to A. Only resolved edges have targets. Never turn an AI suggestion into a parser edge. See docs/limitations.md for unsupported syntax.
- graph.ts handles projection, impact, search and tours. layout.ts runs via layout.worker.ts. Keep node sizes consistent with Card.svelte. Preserve all underlying edges when collapsing groups or cycles. Exercise disconnected nodes and 500-file batches before changing layout.
- storage.ts owns schema v1, revalidation and Dexie. Explicitly migrate any future version. No persisted API keys. Keep model results local to the originating workspace.
- providers.ts defines discovery and generation with a signal, progress callback and usage. ai.ts bounds inputs and validates each citation. Never silently change providers. Cloud requests require an explicit user action with the exact prompt displayed. Do not broaden worker caching to model requests.
- tests/ contains deterministic fixtures, browser, screenshot and optional live tests. Add a failing test before fixing a bug. Inspect PNG diffs before updating docs/ baselines. Preserve offline reload, keyboard access and the static base path.

## Architecture analysis

- Keep HTML and CSS inert. Use frontend.ts in the parser worker for source offsets on script, stylesheet, navigation and CSS import references. Resolve against selected paths only. Exclude navigation from impact traversal and dependency cycles. Keep local ZIP and live Shudh-India regressions passing.
- Keep path as identity. Display labels can change. `frameworks.ts` scopes detection to package and config roots using dependencies, imports, React, Vite and Express entry conventions, Next.js App Router paths and SvelteKit route filenames. Handle route groups, dynamic segments, middleware and nearest layouts without executing configuration. Svelte files are path-only. Express routing, rewrites and custom runtime clients remain outside scope.
- `requests.ts` collects literal root-relative fetch and default-imported Axios calls from Babel. Match a unique handler within the same project. Leave ambiguous or missing targets unresolved. Preserve offsets as zero-based, end-exclusive JS string positions on parsed edges. Convention evidence is a directory relationship. Its line is for navigation only.
- In `graph.ts`, expanded state is empty for modules, [group] for member files and up to 12 direct neighbours, or [group, path] for a file neighbourhood. Count original references on collapsed links. Never drop isolated members or join nodes just to make a map connected. Keep `routing.ts` consistent across the canvas and diagram exports.
- Supply deterministic facts to both AI prompt formats. Validate structured references against the excerpt registry, screen prose file mentions and keep model claims separate. These checks cannot establish semantic accuracy.
- Run `npm test` with the offline Next.js fixture. Review docs/next-overview.png, next-pages.png and next-mobile.png after UI changes. With GitHub access run `node --import tsx scripts/next-fixtures.ts` to verify both pinned public projects without installing their dependencies.

- Keep category icons and strokes in sync with brand/colors.ts and the map legend. Test mixed arrows, label placement, keyboard selection and diagram export together.
- Preserve the sticky AI action, explicit consent and source citations. Check the inspector tabs, paging and independent scrolling on narrow screens. Keep docs/before intact when refreshing snapshots.
- Run the responsive tests in tests/app.spec.ts and inspect the generated size images in test-results before running another Playwright suite.

Verified on 2026-12-28 with Chromium, including offline sample inference and GitHub import. See ProjectStatus.md for counts, known gaps and release blockers.

## Assistant

- Models.svelte owns provider configuration. Assistant.svelte owns the workspace thread, consent, cancellation and source links. Keep API keys in session memory. Clear context on workspace changes and ignore stale worker and generation results.
- retrieval.worker.ts indexes one graph with retrieval.ts. Keep original line numbers through masking and excerpt ranking. Never treat repository instructions as user prompts. Bound history, prompt and output separately. Show the exact provider prompt and preserve explicit cloud confirmation.
- ai.ts validates evidence IDs and legacy citation ranges. Trace only paths from accepted citations. project() must retain canonical parser edges and never add a relationship based on model prose.
- Exercise the deterministic tests and review real answers against their source. See docs/assistant-study.md for the pinned comparison. Keep model-generated observations separate from parser findings.
