# ReasonGraph

A visual argument editor for students, researchers and educators. Built as an independent contribution candidate for [AOSSIE](https://aossie.org/).

![ReasonGraph example workspace](docs/workspace.png)

## Why

A reader reviewing an essay needs to move between a claim, its evidence and competing interpretations. A persistent diagram makes it possible to inspect those links, fix a single mistake and keep the rest of the analysis intact.

## What

Explore three fictional examples without an AI account. Choose **New map** to paste a passage, import TXT, Markdown, DOCX or a text PDF, or start manually. The default is **Local · Ollama** with qwen3:8b. Choosing a PDF or DOCX starts local analysis immediately. Repeating the upload runs a new analysis and keeps both maps with numbered titles. Turn off **Analyze PDFs and DOCX files automatically with Ollama** to review the input first. For other providers or pasted text, click **Analyze document**. Import a ReasonGraph JSON file to restore a project.

- Read each labeled arrow as a sentence from its source to its target. Select the connection for its explanation and source references. Drag from the bottom handle of one card to the top of another.
- Select a card to inspect its original quote and connections. Open **View in source** to highlight the cited block (legacy maps use the first matching quote).
- **Challenge claim** creates a separate AI objection. **Suggest rewording** previews a change before replacement. Undo with Ctrl/⌘ Z and redo with Shift Ctrl/⌘ Z.
- Use **Outline** for a readable list on smaller screens. Tab and Enter open cards. Escape closes the inspector.
- Projects save in this browser. Export JSON for an editable backup with the entire source or PNG for a picture. Share distributes the app link only.

## How to run

Use Node 24 or newer and npm. No application backend or environment file is required.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the address Vite prints. A different host or port has separate browser storage. Maps and original source text live in IndexedDB under **ReasonGraph → maps**. Local storage remembers the last map ID and theme. Opening a saved map or importing JSON does not invoke a model. For newly analyzed maps, the inspector shows the model, completion time and elapsed seconds. Choose **Reanalyze document** in map settings to create a separate version from the original source. Every fresh run makes model requests. Only **Retry failed stage** can reuse validated responses in memory for the current job.

| Provider | Setup and destination |
| --- | --- |
| Browser | Choose WebLLM on a WebGPU device with sufficient memory. The first use downloads Qwen 2.5 1.5B and model assets. Inference runs on device. |
| Ollama | Run Ollama on localhost port 11434. Install qwen3:8b or specify another installed model supporting JSON schemas. Allow only the trusted app origin if required. Hosted pages may be blocked from accessing localhost. |
| Gemini | Select a model available to your Google account and enter your key. Google receives submitted text. The key is kept in memory for this page session. |

Read the [privacy notice](public/privacy.html) and [terms](public/terms.html) before using sensitive material.

## Analysis modes

Choose the provider and mode before selecting a file. **Quick** is the conservative default for local hardware. It combines understanding and extraction for short texts, then discovers relationships. Longer documents get separate overview and synthesis requests. Quick checks structure, references and measurements. Its cards are marked Unchecked for semantic review.

**Deep** adds global synthesis, expanded cards and a separate comparison against original passages using the same model. Use it for complex documents when latency permits. Check flagged interpretations and corrections against the highlighted passages. Open **Measurements to check** in the inspector to review additional values in their original passages. These suggestions are separate from card summaries. Use Focus, Collapse branch, Show all and Outline to navigate larger maps.

ReasonGraph sets no generation deadline or output token cap. Ollama uses an 8,192-token context window. Model and provider limits still apply. Use **Cancel** to stop an active request, including one that stops responding. A malformed response gets up to two targeted repair requests. No provider switch or sentence-based fallback happens automatically.

## Architecture

```mermaid
flowchart LR
  Input[Import] --> Blocks[Numbered source blocks]
  Blocks --> Overview[Understand purpose]
  Overview --> Concepts[Extract across sections]
  Concepts --> Links[Discover relationships]
  Links --> Synthesis[Consolidate graph]
  Synthesis --> Validate[Validate graph]
  Synthesis --> Cards[Deep cards]
  Cards --> Review[Review against sources]
  Review --> Validate
  Validate --> Layout[ELK or radial layout]
  Layout --> Canvas[React Flow and outline]
  Canvas <--> IndexedDB
  Canvas --> Export[JSON or PNG]
```

Read the [pipeline and evaluation report](docs/verification.md), [runtime prompts](prompts.md#runtime-prompts), [prompt library](src/ai/prompts.ts), [runtime prompt assembly](src/ai/orchestrator.ts) and [response schemas](src/ai/schema.ts).

## Verification

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
TEST_OLLAMA=1 npm run e2e
npm run evaluate -- meeting meeting:Deep
```

The last two commands require local Ollama with qwen3:8b. Browser tests build the static app and start preview on port 4178. The test suite uses a simulated Gemini response. No cloud credentials are required.

## Deployment

The build outputs static files in **dist** with relative asset paths. For a standalone repository, select GitHub Actions as the Pages source and manually run **ReasonGraph Pages**. If moved into an AOSSIE application subdirectory, adapt the workflow working directory, lockfile and artifact paths to the parent repository. Verify the final URL before adding canonical metadata and a sitemap.

## Limitations

Exact matching confirms that a passage occurs in a document. It cannot establish truth or validate an interpretation. Maps are limited to 300 concepts and 1,200 edges. Long inputs are processed in batches and may produce separate groups that need manual links. Mammoth extracts DOCX text in the browser, including headings, lists and table cells. Layout and images are omitted. Convert older .doc files to .docx and remove password protection first. Scanned PDFs require OCR elsewhere. Browser model availability depends on hardware. Model downloads can continue after cancellation. A public deployment, final transcript, demo recording and proposal remain separate submission steps.

## Contributing

Run the tests before opening a pull request. Include reproduction steps and screenshots for UI changes. Use fictional inputs and remove credentials from logs. The application source is MIT licensed. Dependencies and model weights have their own licenses.
