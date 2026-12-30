<div name="readme-top"></div>
<p align="center">
  <img src="static/aossie-logo.svg" alt="AOSSIE" width="108">
  <img src="brand/logo.svg" alt="RepoAtlas" width="94">
</p>
<h1 align="center">RepoAtlas</h1>
<p align="center"><strong>Understand any codebase. Find your first contribution.</strong></p>
<h2 align="center">
  <a href="https://manascodez.github.io/Aossie-Incubator-ProgressiveWebApps/">🚀 Open live app</a>
  &nbsp; · &nbsp;
  <a href="https://drive.google.com/file/d/1nETqAJH3xatUavVIJeFsklPAFtGYs1iQ/view?usp=sharing">▶ Watch video demo</a>
</h2>
<p align="center">
  <a href="#setup">Run locally</a> ·
  <a href="#gallery">Screenshots</a> ·
  <a href="docs/deployment.md">Deployment guide</a> ·
  <a href="docs/privacy.md">Privacy</a> ·
  <a href="ProjectStatus.md">Project status</a>
</p>

RepoAtlas maps a web project in your browser. **RepoAtlas AI** answers questions about the code, links to the lines behind each answer and highlights the relevant files on the dependency map.

**Try it without an account.** Open the live app and choose **Explore an example**. In Pocket Notes, choose **Contribute**, enter `dark theme`, open `src/state/theme.ts` and choose **Explore impact** to see which files depend on it.

## 🚀 Features

- **Import a project.** Paste a public GitHub URL, select a local folder or upload a ZIP. Review the selected files before analysis, or restore an exported JSON workspace.
- **Explore three levels.** Start with the architecture overview, open a module and select a file. See frameworks, entry points, API endpoints, unresolved references and cycles. Choose **Back to overview** to return to the full map.
- **Trace a request.** Follow a static `fetch('/api/chat')` call to its matching Next.js route handler when the target is unambiguous. Select an arrow to inspect its source lines. The map also distinguishes imports, re-exports, dynamic imports and framework conventions.
- **Explore static websites.** Follow HTML pages to their scripts, stylesheets and linked pages, then trace CSS `@import` references. Framework detection also covers Next.js App Router, React, Vite, Express and SvelteKit.
- **[Ask RepoAtlas AI](#ask-repoatlas).** Choose Ollama, WebLLM or Gemini. Ask about a repository, module, file or connection. Review the exact request, ask follow-ups, open citations and highlight the cited files on the graph.
- **Inspect the map and conversation side by side.** Drag the sidebar edge to resize it. Questions and answers have separate labels. On mobile, switch between **Answer** and **Map**.
- **Find a first contribution.** Take the guided tour, bookmark files or describe a change in **Contribute**. Check the suggested starting points against the source and inspect the files a change could affect.
- **Save and share.** Reopen saved workspaces offline, export a JSON backup or Markdown inventory, and share diagrams as PNG, SVG or Mermaid.

**Keyboard shortcuts** — Ctrl/Cmd + K searches paths, declarations and source text. F focuses the selected node. Escape closes the inspector.

## 💻 Tech Stack

| Layer | Implementation |
| --- | --- |
| Frontend | Svelte 5, static SvelteKit, TypeScript, Vite, Tailwind CSS and Lucide |
| Analysis | Babel, HTML and CSS reference readers, Web Workers |
| Visualisation | Svelte Flow and ELK |
| Storage | Dexie and IndexedDB for local saves, JSON for portable workspaces |
| RepoAtlas AI | Ollama, WebLLM and Gemini with graph-based retrieval and Zod validation |
| Testing | Vitest, V8 coverage, Playwright and axe |

The application runs as a static site. It needs no application server or database account. The browser contacts GitHub for public imports and the selected provider for requested inference.

## ✅ Project Checklist

- [x] [Live app on GitHub Pages](https://manascodez.github.io/Aossie-Incubator-ProgressiveWebApps/) and [demo on Google Drive](https://drive.google.com/file/d/1nETqAJH3xatUavVIJeFsklPAFtGYs1iQ/view?usp=sharing) linked and reachable without signing in
- [x] [Desktop and mobile screenshots](#gallery), architecture diagram and walkthroughs
- [x] GitHub, ZIP and folder imports, dependency inspection, offline reload and export checks
- [x] [Model setup](#model-setup), request preview, session-only keys and [local model evaluation](docs/assistant-study.md)
- [x] Versioned [retrieval prompts](src/lib/retrieval.ts), [citation checks](src/lib/ai.ts) and [development history](prompts/)
- [x] Gemini safety filters, request caps and [rate-limit handling](docs/model-compatibility.md#safeguards-and-limits) tested with simulated responses. Local moderation depends on the selected model.
- [x] [Accessibility, privacy and provider checks](security-reviews/implementation-checks.md) run by the project team
- [x] Production build, 55 unit tests and 32 Chromium tests passed. The TypeScript core reached 96.04% line coverage. [See the test scope](ProjectStatus.md#verified-runs).

**Before submission**, record the [independent reviews](security-reviews/implementation-checks.md#independent-review-handoff), confirm the uploaded video meets the [AOSSIE video guide](https://github.com/AOSSIE-Org/Info/blob/main/Guides/Videos.md) and include the video, screenshots and AI tool disclosures in the pull request. See [known limitations](docs/limitations.md).

## 🔗 Repository Links

[Incubator](https://github.com/AOSSIE-Org/Incubator-ProgressiveWebApps) · [Contributor fork](https://github.com/ManasCodez/Aossie-Incubator-ProgressiveWebApps) · [Application source](src/) · [Tests](tests/) · [Brand assets](brand/Brand.md)

## 🏗️ Architecture Diagram

```mermaid
flowchart LR
  Input[GitHub / ZIP / folder / JSON] --> Preview[File selection or restore]
  Preview --> Parser[Parser worker]
  Parser --> Graph[Canonical graph]
  Graph --> Layout[Layout worker]
  Layout --> Map[Map and explorer]
  Graph --> Retrieval[Selected snippets]
  Retrieval --> Model[RepoAtlas AI]
  Model --> Checks[Citation checks]
  Checks --> Inspector[Inspector]
  Graph --> Inspector
  Map --> Local[IndexedDB / exports]
```

See [architecture and algorithms](docs/architecture.md), [privacy](docs/privacy.md) and [deployment](docs/deployment.md).

## 🔄 User Flow

```mermaid
flowchart TD
  A[Open RepoAtlas] --> B{Choose a starting point}
  B --> C[Open Pocket Notes]
  B --> D[Import GitHub, ZIP or folder]
  B --> E[Restore a workspace]
  D --> F[Review selected files]
  F --> G[Explore modules]
  C --> G
  E --> G
  G --> H[Select a file or arrow]
  H --> I[Inspect source and impact]
  H --> J[Ask RepoAtlas AI and review the request]
  J --> K[Check citations on the map]
  K --> I
  I --> L[Bookmark, save or export]
```

### Key User Journeys

**Trace a feature.** Open Pocket Notes and ask RepoAtlas AI how search works. Choose **Highlight on graph** and open a citation to check how the code filters notes.

**Plan a contribution.** Search for `theme`, inspect its dependents and use the tests to decide what to verify.

**Resume offline.** Save a workspace, reopen it from Recent workspaces and export JSON as a backup.

### Exploring an application

Start in **Overview**. Each card represents a module, including modules with a single file. Numbers on arrows count source references in that direction. The architecture inspector lists frameworks, languages, module sizes, entry points, endpoints, dependency status and cycles.

1. Open **Pages** to see its files and internal dependencies. Dashed cards show up to 12 directly connected files from other modules.
2. Select **Dashboard** to see its immediate callers and dependencies. File cards show the original path below the label. The inspector has the full path and source links.
3. Select an arrow for the individual references behind it. Long dashes indicate HTTP requests and short dashes indicate layout conventions. Select the module name to return to its files, or choose **← Back to overview** above the map to see all modules.

Use the lower-left legend to decode arrow colours and patterns. Hover a card to trace its neighbours. A mixed arrow combines several kinds of reference. The canvas counts visible arrows, while the inspector counts the underlying references. Use **Modules** to search and sort groups or **Dependencies** to filter references by status and kind. **Overview** shows language shares by file count.

On desktop, drag the left edge of the right sidebar to resize it. The inspector and AI conversation share your chosen width in the current workspace. Double-click the handle to reset it. With the handle focused, use the arrow keys to resize, Home or End for the limits, and Enter to reset.

**Explain with AI** stays at the top of the inspector as you scroll. It uses the selected context and requires an explicit request. Check the linked source before relying on an interpretation. On phones the inspector opens as a bottom sheet. Close it to use the whole canvas.

Try this with the folder `tests/fixtures/next-app`. Dashboard calls `/api/chat`. The health handler stays disconnected because the fixture contains no detected caller.

### Supported conventions

RepoAtlas checks package dependencies, imports, config filenames and source paths. It recognises Next.js, React, Vite, Express and SvelteKit. Conventional root and `src/` entries include main, index, app and server files. These are candidates based on source evidence. RepoAtlas never runs a project's configuration.

- Static sites show HTML and HTM files in **Pages**, CSS in **Stylesheets** and linked JavaScript in **Scripts** for common root and js/ layouts. Open a page to inspect script sources, stylesheet links and explicit HTML navigation. CSS files expose top-level `@import` references. For a GitHub workspace saved before HTML and CSS support, save your work, choose **Refresh repository** and then **Analyse selection** to include the new files.
- Next.js App Router supports `app/` and `src/app/`, pages, layouts, route handlers, middleware and proxy files. Route groups are omitted from URLs. Dynamic and catch-all segments remain visible. Pages and nested layouts link to their nearest layout by directory.
- SvelteKit supports conventional `src/routes` names including `+page`, `+layout` and `+server`. Svelte components contribute path information only.
- The parser distinguishes imports, type imports, re-exports, require calls and dynamic imports. It reads strict JSON `paths` and `baseUrl` settings. Literal root-relative fetch calls and default-imported Axios requests can link to a unique local handler. Computed URLs, rewrites, custom clients and Express runtime routing are outside this analysis.
- RepoAtlas AI grounds its explanations in the analysis summary and selected source excerpts. RepoAtlas checks cited paths and line ranges against the supplied excerpts, screens file mentions in prose and labels model claims separately. Model output cannot change the graph.

<a id="setup"></a>
## 🍀 Getting Started

### Prerequisites

Install Node.js and npm. Development was tested with Node 26. Use a modern browser. WebGPU is needed only for in-browser inference.

### Installation

From a fresh checkout of the contributor fork, run the following commands. If you already have the project, start with `npm ci` in the folder containing its `package.json`.

```sh
git clone https://github.com/ManasCodez/Aossie-Incubator-ProgressiveWebApps.git
cd Aossie-Incubator-ProgressiveWebApps/projects/ManasCodez/repo-atlas
npm ci
npx playwright install chromium
npm run dev
```

Open [localhost:5173](http://localhost:5173/) or the URL Vite prints. Choose **Explore an example**. No API key or environment file is needed. For hosting under a subpath, configure `BASE_PATH` and `SITE_URL` as described in the [deployment guide](docs/deployment.md).

### Production and offline use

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

RepoAtlas AI supports Ollama, WebLLM and Gemini. You can explore the map, search files and trace dependencies before connecting a model.

Open **Models** and choose a provider. Use **Test & list models** and select a model. Start from a file or arrow in the workspace and choose **Explain with AI**.

| Provider | Setup |
| --- | --- |
| Ollama | Open **Models → Ollama → Set up Ollama** for device-specific instructions. Start Ollama, install a chat model and choose **Test & list models**. |
| WebLLM | Choose a model from the installed catalog on a WebGPU device. The first request downloads model files. |
| Gemini | Enter your own key for this session. Review the displayed prompt before sending it to Google. Charges may apply. Set a page-level request cap in model settings. |

If Qwen 3.5 returns an empty answer, select **Thinking off** in the assistant settings and retry. **Automatic** already applies this setting to Qwen 3.5.

See [provider instructions](docs/model-compatibility.md) and [evaluation results](docs/evaluation.md). A valid citation establishes that a range exists. Check whether the claim actually follows from it.

### Testing

```sh
npm test
```

This runs strict checking, Vitest with V8 coverage, a static build and Playwright on the built site. It includes axe and screenshot assertions. The coverage report measures TypeScript modules under `src/lib`. Browser flows exercise the Svelte UI separately. Use `npm run check`, `npm run unit` or `npm run e2e` to isolate a stage. Browser tests expect a fresh build. See [evaluation](docs/evaluation.md) for the separate live suites.

To repeat the public Next.js checks, run `node --import tsx scripts/next-fixtures.ts` with GitHub access. It reads pinned revisions of [Commerce](https://github.com/vercel/commerce/tree/f7521d57d29f0eb3d23c1399cf9bb299d61fcd21) and the [Postgres auth starter](https://github.com/vercel/nextjs-postgres-auth-starter/tree/fde8ecf1da9337223081f70cf88b420060039d6e) into memory and checks the resulting graph.

<a id="gallery"></a>
## 📱 App Screenshots

![RepoAtlas architecture map and inspector](docs/map.png)

| Import | Trace an API | Ask RepoAtlas |
| --- | --- | --- |
| [![Welcome](docs/welcome.png)](docs/welcome.png) | [![Next.js pages](docs/next-pages.png)](docs/next-pages.png) | [![AI trace](docs/ai-flow.png)](docs/ai-flow.png) |

<p align="center">
<img src="docs/mobile.png" width="245" alt="Mobile import">
<img src="docs/mobile-map.png" width="245" alt="Mobile file inspector">
<img src="docs/ai-mobile.png" width="245" alt="Mobile assistant">
</p>

[Static frontend](docs/static-frontend.png) · [Next.js overview](docs/next-overview.png) · [Light theme](docs/light-map.png) · [Commerce](docs/commerce.png)

## 🙌 Contributing

<p align="center">
  <a href="https://aossie.org/">AOSSIE</a> ·
  <a href="https://t.me/+bMWGzaMTMa8xN2Ex">Telegram</a> ·
  <a href="https://x.com/aossie_org">X</a> ·
  <a href="https://discord.gg/hjUhu33uAn">Discord</a> ·
  <a href="https://www.linkedin.com/company/aossie/">LinkedIn</a> ·
  <a href="https://www.youtube.com/@AOSSIE-Org">YouTube</a>
</p>

Follow the [contribution guide](https://github.com/AOSSIE-Org/Info/blob/main/CONTRIBUTING.md) and [project instructions](AGENTS.md). Add a failing fixture for a bug, implement the fix and run `npm test`. Inspect visual differences before intentionally updating screenshot baselines. Keep changes inside this project. Disclose AI use and remove private material from prompts.

Include screenshots, the video link and the AI tools used in the pull request description. Only the contributor can decide whether to sign [CAA.md](CAA.md).

## ✨ Maintainers

[ManasCodez](https://github.com/ManasCodez) is the contributor and project contact. See [MAINTAINERS.md](MAINTAINERS.md).

## 📍 License

Copyright © 2026 AOSSIE. RepoAtlas uses the [GNU General Public License v3](LICENSE). See [third-party credits](CREDITS.md).

## 💪 Thanks to All Contributors

Thank you to AOSSIE and everyone who tests a repository, reports an incorrect connection or improves the documentation. Development assistance included OpenAI Codex.

[Back to top](#readme-top)
