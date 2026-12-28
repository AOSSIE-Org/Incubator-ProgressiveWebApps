<div align="center">
<img src="brand/logo.svg" width="74" alt="RepoAtlas navigation mark">

# RepoAtlas

**Understand any codebase. Find your first contribution.**

[Getting started](#getting-started) · [Screenshots](#app-screenshots) · [Architecture](docs/architecture.md) · [Model setup](docs/model-compatibility.md) · [Privacy](docs/privacy.md)
</div>

A first contribution often starts with several open tabs, a stack of imports and a guess about which file matters. RepoAtlas turns HTML, CSS, JavaScript and TypeScript projects into a local, interactive dependency map. Select an arrow to see its source references or the directory convention behind it. Trace which entry points and tests could be affected before you edit a file.

This is an independent [AOSSIE incubator](https://github.com/AOSSIE-Org/Incubator-ProgressiveWebApps) contribution from ManasCodez. **Work in progress.** No public deployment or demonstration video has been published. See the [recording guide](docs/video.md).

## Features

- Inspect a public GitHub tree at a pinned commit or choose a ZIP, local folder or previously exported JSON workspace. Review the file selection before parsing.
- Explore the bundled Pocket Notes sample without signing in. It uses the same parser as imported projects.
- Follow imports and re-exports through modules and cycles. Compare layouts, drag nodes, undo moves, filter the graph and inspect source ranges. A → B means A imports or depends on B.
- Search paths, declarations and text with Ctrl/Cmd + K. Use F to focus the selected node and Escape to dismiss the inspector. Browse the Explorer as a keyboard-accessible outline.
- Try **Contribute** with “dark theme” in Pocket Notes. Inspect `src/state/theme.ts`, then **Explore impact** to follow the path from the renderer to the application entry point. Candidates are suggestions. You decide where edits belong.
- Follow the tour, bookmark files and save locally. Save again after edits. Use the home screen to reopen, rename, duplicate or delete saved workspaces.
- Export a versioned JSON workspace, a Markdown inventory, or an SVG, PNG or Mermaid diagram. Sharing offers a link to the application or a public GitHub import.
- Optionally request explanations from WebLLM, Ollama or Gemini. The map, impact explorer, search and tours work without an AI provider.

## Exploring an application

Start in **Overview**. Each card represents a module, including modules with a single file. Numbers on arrows count source references in that direction. The architecture inspector lists frameworks, languages, module sizes, entry points, endpoints, dependency status and cycles.

1. Open **Pages** to see its files and internal dependencies. Dashed cards show up to 12 directly connected files from other modules.
2. Select **Dashboard** to see its immediate callers and dependencies. File cards show the original path below the label. The inspector has the full path and source links.
3. Select an arrow for the individual references behind it. Long dashes indicate HTTP requests and short dashes indicate layout conventions. Select the module name to return to its files, or choose **← Back to overview** above the map to see all modules.

Use the lower-left legend to decode arrow colours and patterns. Hover a card to trace its neighbours. A mixed arrow combines several kinds of reference. The canvas counts visible arrows, while the inspector counts the underlying references. Use **Modules** to search and sort groups or **Dependencies** to filter references by status and kind. **Overview** shows language shares by file count.

**Explain with AI** stays at the top of the inspector as you scroll. It uses the selected context and requires an explicit request. Check the linked source before relying on an interpretation. On phones the inspector opens as a bottom sheet. Close it to use the whole canvas.

Try this with the folder `tests/fixtures/next-app`. Dashboard calls `/api/chat`. The health handler stays disconnected because the fixture contains no detected caller.

### Supported conventions

RepoAtlas checks package dependencies, imports, config filenames and source paths. It recognises Next.js, React, Vite, Express and SvelteKit. Conventional root and `src/` entries include main, index, app and server files. These are candidates based on source evidence. RepoAtlas never runs a project's configuration.

- Static sites show HTML and HTM files in **Pages**, CSS in **Stylesheets** and linked JavaScript in **Scripts** for common root and js/ layouts. Open a page to inspect script sources, stylesheet links and explicit HTML navigation. CSS files expose top-level `@import` references. For a GitHub workspace saved before HTML and CSS support, save your work, choose **Refresh repository** and then **Analyse selection** to include the new files.
- Next.js App Router supports `app/` and `src/app/`, pages, layouts, route handlers, middleware and proxy files. Route groups are omitted from URLs. Dynamic and catch-all segments remain visible. Pages and nested layouts link to their nearest layout by directory.
- SvelteKit supports conventional `src/routes` names including `+page`, `+layout` and `+server`. Svelte components contribute path information only.
- The parser distinguishes imports, type imports, re-exports, require calls and dynamic imports. It reads strict JSON `paths` and `baseUrl` settings. Literal root-relative fetch calls and default-imported Axios requests can link to a unique local handler. Computed URLs, rewrites, custom clients and Express runtime routing are outside this analysis.
- Optional AI explanations use the analysis summary and selected source excerpts. RepoAtlas checks cited paths and line ranges against the supplied excerpts, screens file mentions in prose and labels model claims separately. Model output cannot change the graph.

## Getting started

Use a recent Node.js release with npm. Tested with Node 26.0.0. Run everything from this project directory.

```sh
npm ci
npx playwright install chromium
npm run dev
```

Open the local address Vite prints. For installation and offline testing, use the production build.

```sh
npm run build
npm run preview
```

Visit the preview online once, allow the service worker to finish installation, then use the browser’s Install command or Add to Home Screen where available. Save a project, disconnect and reload. Reopen it from Recent workspaces or import a new local ZIP. Development mode skips service-worker installation. Browser storage can be evicted. Keep a JSON backup in a safe place.

### Ask RepoAtlas

Choose **Explain with AI** on a repository, module, file or arrow. Use the gear to select a model. Generate an overview or enter a question such as “How does searching notes work, from loading through rendering?” Shift+Enter adds a line. Review **Exact request** before sharing code. Gemini needs a second confirmation. Opening the panel only prepares context.

Use **Highlight on graph** to see cited files and the parser links between them. Step through the answer or select a citation to check the original lines. **Exit flow** returns to the normal map. On phones use **Answer** and **Map** to switch views.

Ask **What could break?** on a specific file to see dependent paths. Choose **Find a contribution** to set an experience level and area of interest before sending. Suggestions need review. Follow-ups use the latest turn in the same scope. **New conversation** clears the thread. Explicit workspace saves may retain the answer cache.

[Read the live Qwen comparison](docs/assistant-study.md) · [Desktop](docs/ai-desktop.png) · [Highlighted files](docs/ai-flow.png) · [Mobile](docs/ai-mobile.png)

### Model setup

Open **Models** and choose a provider. Use **Test & list models** and select a model. Start from a file or arrow in the workspace and choose **Explain with AI**.

| Provider | Setup |
| --- | --- |
| Ollama | Start a local service, install a chat model and set the loopback endpoint. Allow the app origin if required. |
| WebLLM | Choose a model from the installed catalog on a WebGPU device. The first request downloads model files. |
| Gemini | Enter your own key for this session. Review the displayed prompt before sending it to Google. Charges may apply. |

See [provider instructions](docs/model-compatibility.md) and [evaluation results](docs/evaluation.md). A valid citation establishes that a range exists. Check whether the claim actually follows from it.

## Tech stack and architecture diagram

Svelte 5, static SvelteKit, strict TypeScript, Vite, Tailwind, Lucide and native dialogs. Babel supplies one browser AST for JS, JSX, TS and TSX. JSON and Markdown have lightweight readers. Svelte Flow renders the graph. A typed adjacency index keeps source references on each edge and supplies traversal without a second graph store. ELK runs in a separate worker. Dexie stores opt-in workspaces. Zod validates portable data and model replies.

```mermaid
flowchart LR
  Input[GitHub / ZIP / folder / JSON] --> Preview[File selection or restore]
  Preview --> Parser[Parser worker]
  Parser --> Graph[Canonical graph]
  Graph --> Layout[Layout worker]
  Layout --> Map[Map and explorer]
  Graph --> Retrieval[Selected snippets]
  Retrieval --> Model[Optional inference]
  Model --> Checks[Citation checks]
  Checks --> Inspector[Inspector]
  Graph --> Inspector
  Map --> Local[IndexedDB / exports]
```

See [architecture and algorithms](docs/architecture.md), [privacy](docs/privacy.md) and [deployment](docs/deployment.md).

## Testing

```sh
npm test
```

This runs strict checking, Vitest with V8 coverage, a static build and Playwright on the built site. It includes axe and screenshot assertions. The coverage report measures TypeScript modules under `src/lib`. Browser flows exercise the Svelte UI separately. Use `npm run check`, `npm run unit` or `npm run e2e` to isolate a stage. Browser tests expect a fresh build. See [evaluation](docs/evaluation.md) for the separate live suites.

To repeat the public Next.js checks, run `node --import tsx scripts/next-fixtures.ts` with GitHub access. It reads pinned revisions of [Commerce](https://github.com/vercel/commerce/tree/f7521d57d29f0eb3d23c1399cf9bb299d61fcd21) and the [Postgres auth starter](https://github.com/vercel/nextjs-postgres-auth-starter/tree/fde8ecf1da9337223081f70cf88b420060039d6e) into memory and checks the resulting graph.

## App screenshots

Captured from the running app with Chromium. Mobile images use a 390 × 844 viewport.

Compare the earlier [welcome page](docs/before/welcome.png), [desktop map](docs/before/map.png) and [mobile inspector](docs/before/mobile-map.png) with the images below. See also the [light theme](docs/light-map.png) and [Commerce overview](docs/commerce.png).

![Welcome and repository import](docs/welcome.png)
![Desktop dependency map and explorer](docs/map.png)
![Shudh-India pages, scripts and stylesheets](docs/static-frontend.png)
![Next.js architecture with counted module links](docs/next-overview.png)
![Pages with their direct dependencies](docs/next-pages.png)

<img src="docs/next-mobile.png" width="315" alt="API routes with caller context on mobile">

<img src="docs/mobile.png" width="315" alt="Mobile repository import"> <img src="docs/mobile-map.png" width="315" alt="Mobile theme file inspector">

## Project checklist and roadmap

- [x] Static build, local parsing, source navigation and offline browser checks
- [x] Desktop and mobile screenshots, opt-in model controls and source validation
- [ ] Independent accessibility, privacy and security review
- [ ] Human-rated model comparisons and additional browser coverage
- [ ] Contributor review of the unsigned CAA, deployment and demonstration recording

See [known limitations](docs/limitations.md). Priorities include package-aware grouping for large monorepos, additional language parsers, and comparing model explanations with maintainer-reviewed reference answers.

## Contributing

Follow the [contribution guide](https://github.com/AOSSIE-Org/Info/blob/main/CONTRIBUTING.md) and [project instructions](AGENTS.md). Add a failing fixture for a bug, implement the fix and run `npm test`. Inspect visual differences before intentionally updating screenshot baselines. Keep changes inside this project. Disclose AI use and remove private material from prompts. The incubator requires a draft title beginning with `WIP:` while the video is missing.

## Maintainers, credits and license

Contributor and project contact · [ManasCodez](https://github.com/ManasCodez). Developed with OpenAI Codex. Thanks to [AOSSIE](https://aossie.org/) for the incubator and the [2027 project brief](https://github.com/AOSSIE-Org/Info/blob/main/Programs/GoogleSummerOfCode/2027/Ideas.md). See [credits](CREDITS.md) and [brand guide](brand/Brand.md).

Copyright AOSSIE · [GNU General Public License v3](LICENSE). Third-party components retain their licenses.
