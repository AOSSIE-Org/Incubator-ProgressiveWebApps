# ReasonGraph repository guide

This file describes the current application and gives future contributors a practical handoff. It records observed behavior and known issues. Update it when a change alters user-visible behavior, a test result, or a known limitation.

## Project purpose

ReasonGraph is a browser-based workspace for inspecting concepts and their relationships in source documents. A user can paste or import a document, analyze it with a selected model, inspect source passages, edit a graph, and save or export the project.

The project is client-side. The application has no server component. Ollama runs separately on the user's computer. Gemini is an optional remote provider and receives document text when selected. WebLLM downloads model assets to run in the browser.

## Current development commands

- Install dependencies with `npm ci`.
- Run the dev server with `npm run dev -- --host 127.0.0.1`.
- Type check and build static assets with `npm run build`.
- Run unit tests with `npm test`.
- Build and run Playwright tests with `npm run e2e`.
- Run the local Qwen evaluation harness with `npm run evaluate -- meeting`, `npm run evaluate -- meeting:Deep`, or a fixture name from `scripts/fixtures.mjs`.
- Run local PDF evaluations by setting `RESUME_PDF` or `PAPER_PDF` to a local path and passing `resume` or `paper`. The harness uses Ollama model `qwen3:8b`. Keep personal input files and logs out of version control.
- Regenerate the prompt reference in `prompts.md` with `node scripts/prompts.mjs`.

There is no application output-token cap or automatic request deadline. The user can cancel through the UI. Ollama uses a configured context size of 8192 tokens. Providers and models may impose their own limits.

## Application structure and behavior

### UI and project lifecycle

- `src/main.tsx` owns the React application, provider and mode settings, import dialog, IndexedDB persistence, project history, undo and redo, source inspector, edits, exports, and AI suggestions.
- `src/Canvas.tsx` renders cards and labeled edges with React Flow. It supports selection, drag, focus, branch collapse, large-map overview, outline view, zoom, layout, dynamic category badges, and edge inspection.
- `src/style.css` contains the interface styling and responsive behavior.
- New projects and reanalysis get new IDs. Reanalysis records the parent project and leaves the previous project available. Fresh analyses make fresh provider calls. The explicit retry action may reuse valid stage checkpoints held in memory for that job.
- Maps are saved in IndexedDB. A Gemini key remains in page memory and is not intentionally written to a project or prompt. JSON export includes the original source and project data. PNG export renders the visible graph.
- Manual map creation, editing, node and edge changes, undo and redo, source passage navigation, sharing the app URL, and map deletion are available.
- Editing a node marks connected edges as needing review. Existing maps can omit newer optional fields and remain parseable.
- The new map dialog accepts PDF, DOCX, TXT, Markdown and ReasonGraph JSON. PDF and DOCX are automatically analyzed with Ollama when that option is selected. Otherwise extracted text is shown for review before analysis.

### File ingestion

`src/services.ts` exports:

- `readFile(file)` extracts DOCX text with Mammoth, reads TXT/Markdown/JSON text, and extracts PDF page text with PDF.js. PDFs preserve form-feed page separators for page-aware source blocks.
- `save(project, format, dark)` downloads a JSON or PNG export.
- `suggestion(...)` runs the challenge or reword stage and returns a proposed text change for the user to review.

PDFs must contain extractable text. Scanned pages have no OCR path. DOCX text is extracted without preserving page layout or embedded images. Legacy `.doc` files are unsupported.

### AI pipeline

`src/ai/orchestrator.ts` exports `analyze`, `session`, and a pipeline version string.

1. Preprocess source text into numbered, offset-preserving blocks.
2. For Deep or long input, ask the model to describe document type, purpose, subject, audience, contribution, themes, and graph strategy.
3. Extract concepts section by section. For short Quick inputs, understanding and extraction are combined. Validate each concept against its cited source blocks.
4. On long inputs, ask the model to select up to four recurring omitted numeric values. Keep these as separate source-linked measurement suggestions. They do not modify card summaries or relationship prompts.
5. Discover directed relationships with plain-language labels. Validate IDs and numeric wording. Drop vague labels and keep valid links from the same response. Mark edges inferred when endpoints do not share source references.
6. For Deep, multi-section, or disconnected graphs, synthesize a root and featured cards and consider merge proposals. Invalid or conflicting merge suggestions are ignored and flagged. A further relationship request gets one chance to link representative nodes from separate groups.
7. Deep asks for expanded card titles, summaries, and descriptions. Each rewritten field is validated separately. A bad summary or title preserves the extracted card. A bad description is discarded. Missing cards remain as extracted and are flagged. The pipeline then performs a separate source review.
8. Programmatically validate source references, graph structure, selected numeric comparisons, schema shape, and response lengths before creating the project.
9. Return source blocks, concepts, edges, overview, component count, optional measurement suggestions and review states. The UI applies layout and saves the result.

Invalid model JSON or validation output gets up to two repair attempts per stage. Provider errors and cancellation stop the run. There is no silent sentence-excerpt fallback.

### Schemas, checks and layout

- `src/ai/schema.ts` defines Zod schemas for overview, concepts, relationships, synthesis, card writing, review, settings, and the provider request.
- `src/ai/checks.ts` implements number and qualifier checks, selective restoration of omitted approximation words, citation hints, evidence lookup, incomplete-concept checks, vague-link detection, and connected-component counting.
- `src/ai/source.ts` implements source block preprocessing, normalization, approximate token counting, batching, section grouping, and candidate discovery for recurring measurements.
- `src/model.ts` defines graph and project schemas, legacy-compatible optional metadata, quote and reference integrity checks, category list, node dimensions, ELK layout, radial-star layout and example projects.
- `src/ai/providers.ts` implements WebLLM, Ollama and Gemini adapters behind a shared provider interface.
- `src/ai/prompts.ts` holds the shared system instruction and stage prompts. The generated prompt reference is `prompts.md`.

## Function and module inventory

This inventory follows the current source tree. UI components are listed by their role because most are private to `main.tsx` or `Canvas.tsx` rather than public exports.

### `src/ai/source.ts`

- `block`: Zod schema for one source passage, including stable ID, source offsets, optional PDF page, section, text and repetition marker.
- `normalize`: joins words split by line-ending hyphens, collapses whitespace and trims.
- `normalizeMeasurements`: normalizes spaced decimal separators and percentage signs while keeping a page number after a form-feed separate.
- `preprocess`: splits immutable input into numbered, source-offset-preserving passages, tracks PDF pages and headings, and marks repeated blocks.
- `renderBlock`: formats one passage with its ID and repeated marker for prompts.
- `estimate`: approximate prompt token cost; it is a budget heuristic, not a tokenizer.
- `batches`: groups items under an estimated budget and errors when one item alone is too large.
- `sectionBatches`: keeps sections together where possible and batches long sections.
- `recurringMeasurements`: finds repeated numeric values not already represented in summaries and returns up to eight cited prose candidates under a prompt budget.

### `src/ai/checks.ts`

- `restoreApproximation`: restores a dropped “about” only if every matching source value agrees on its qualifier and recognized unit.
- `checkNumbers`: rejects unsupported numbers, units, comparison qualifiers and some changed expected-versus-completed claims.
- `citationHints`: lists source-block candidates for numeric values to help a repair prompt.
- `evidence`: resolves block IDs to source text and rejects unknown IDs.
- `checkConcept`: rejects a small set of obvious fragments and validates concept numbers against cited source text.
- `readableLabel` and `vague`: normalize edge labels and identify generic labels that do not explain a relationship.
- `checkLink`: validates both endpoints and checks label/explanation numbers against endpoint evidence.
- `components`: returns connected groups for graph review and layout decisions.

### `src/ai/schema.ts`

- `short`, `category`, `overview`, `concept`, `links`, `synthesis`, `cards`, `review` and `config` are the Zod schemas used by individual pipeline stages and settings.
- `explanationPattern` constrains relationship explanation text.
- `defaults` selects Quick mode by default. `Request` and `Provider` describe the provider boundary: prompt, output schema, temperature, cancellation signal and raw JSON result.

### `src/ai/providers.ts`

- `providers` supplies the UI choices, default model names and setup notes. Ollama defaults to `qwen3:8b`.
- `provider(index, model, key, progress)` creates a common provider function for WebLLM, Ollama or Gemini. It handles provider-specific requests, schema formatting where supported, WebGPU checks, model loading progress, Gemini key checks and abort signals. Browser inference and live Gemini have not been verified against real services in the latest recorded verification.

### `src/ai/orchestrator.ts`

- `version` identifies the current analysis pipeline revision.
- `session(provider, options)` creates an analysis session. The session exposes its current stage/progress, supports abort, runs one named stage with schema validation and repair attempts, and supports retrying a failed stage while keeping successful in-memory stage results.
- `analyze(source, provider, options)` coordinates preprocessing, document understanding, extraction, optional measurement candidates, relationship discovery, synthesis, optional Deep card writing/review, validation and final project construction. Analysis creates a new map; saving and layout are handled by the app.
- Internal helpers assemble prompts, parse/validate model JSON, preserve extracted fields when rewritten card fields fail checks, reconcile IDs, and validate final graph size and references. They are not intended as a stable external API.

### `src/model.ts`

- `kinds`, `graph` and `project` define the allowed category set and validate graph/project data, including imported legacy optional fields.
- `uid` makes a UUID.
- `dimensions` estimates card width/height from its content and category.
- `radialStar` places cards around the root for star-like maps.
- `layout` runs ELK for directional graph layout and returns a laid-out project.
- `example` creates a project from example content. `samples` provides the bundled example projects.

### `src/services.ts`

- `suggestion` asks the selected provider for a challenge or rewording proposal; the UI presents it for review.
- `readFile` reads PDF, DOCX, TXT, Markdown or ReasonGraph JSON input. PDF.js and Mammoth run in the browser.
- `save` downloads project data as JSON or the rendered canvas as PNG.
- Re-exports `providers` for the app UI.

### `src/Canvas.tsx`

- `categoryIndex` and `categoryStyle` map model-provided category names to stable icon/color presentation.
- `Badge` renders the category badge.
- Private `Card` and `Relation` render nodes and directed labeled edges with React Flow handles and inspection behavior.
- `Canvas` owns graph canvas interactions: selection, dragging, connections, focus, collapse/expand, overview/outline mode, zoom, fit and layout display.

### `src/main.tsx`

- `Modal` supplies dialog behavior for create/import/settings flows.
- `AnalysisProgress` displays stage progress and cancellation while analysis is active.
- `App` coordinates provider and mode controls, new-map and file flows, IndexedDB reads/writes, project switching/deletion, graph edits, undo/redo, source inspection, challenge/reword suggestions, reanalysis, retry, theme, responsive navigation and exports.
- The IndexedDB database is `ReasonGraph`, with a `maps` table. The selected project ID and theme are also remembered in local storage.

### Scripts and test coverage

- `scripts/evaluate.mjs` loads the app's actual orchestrator through Vite and can run named synthetic fixtures or local PDF inputs against Ollama. Local PDF paths come from `RESUME_PDF` and `PAPER_PDF`; do not copy those files into the repository.
- `scripts/fixtures.mjs` contains synthetic analysis inputs. `scripts/prompts.mjs` rebuilds the generated section in `prompts.md` from the actual prompt definitions.
- `src/ai/*.test.ts`, `src/model.test.ts`, `src/paper.test.ts` and `src/resume.test.ts` exercise stage behavior, numeric/source checks, layout, and representative paper/resume fixtures. `tests/editor.spec.ts` covers browser workflows including persistence, import, editing and cancellation. These tests demonstrate code behavior, not semantic correctness of every live model output.
- `public/logo.svg`, `public/llms.txt`, `public/robots.txt`, `public/terms.html` and `public/privacy.html` are current public-facing project/support files. `docs/workspace.png` is the README screenshot. `docs/verification.md` contains prior detailed evaluations; it has historical counts and observations that may predate the current change. Treat the date of the run in that document as part of each claim.

## Working features

- React, TypeScript and Vite static build.
- React Flow canvas, ELK layered layout, radial star layout, dynamic node dimensions, labeled edge inspection, focus, collapse, overview, outline, keyboard use, responsive view, and light/dark theme.
- Local IndexedDB persistence, project restore, JSON/PNG export, repeated fresh analysis, parent-linked reanalysis, and edit-aware relationship warnings.
- PDF, DOCX, TXT, Markdown and JSON import.
- Ollama default model `qwen3:8b`, optional WebLLM and Gemini adapters, provider key handling, output-schema request to compatible providers, cancellation, progress, and user-triggered stage retry.
- Quick and Deep modes with structural validation, numeric checks, repair attempts, expanded cards, and source review.
- Separately displayed long-document measurement suggestions that open a cited source block.
- Unit and browser regression coverage for import, source grounding, provider behavior, map editing, cancellation, persistence, DOCX, and Deep-mode partial card output.

## Known problems and limits

### Confirmed live résumé issue

The supplied 2,872-character Resume.pdf was last run through local Qwen in Deep mode. Qwen extracted 10 concepts, then its relationship request ran for about five minutes and Ollama returned HTTP 500. The map did not complete that live run. A subsequent run was started after adding partial card recovery, but it was not confirmed complete before this handoff. Do not describe the supplied résumé's current live Deep run as successful.

Earlier versions of the failure reached card writing and rejected the model's rendering of a source count such as `300+`. Current code preserves the original extracted card when an expanded rewrite fails numeric validation and continues review. Tests cover this behavior. Live completion of the supplied résumé remains to be rerun.

### Other known limitations

- The model's semantic quality is not guaranteed by a valid source block. It can connect unrelated concepts, overstate causation, omit important ideas, or choose a weak relationship. Manual source inspection remains necessary.
- Relationship explanations are constrained to avoid digits because models confused graph IDs with measurements. Valid links can still have a semantically wrong direction or verb.
- Concept deduplication across sections is limited. The live Transformer paper produced repeated meanings in an earlier run. Cross-section title context and synthesis help, but do not guarantee semantic deduplication.
- Deep mode can make many sequential calls. Removing an automatic deadline means a slow provider can continue until the user cancels or the provider finishes/fails.
- Qwen can return fewer expanded cards than requested. The application preserves extracted cards and flags missing expansions, but the underlying model behavior remains.
- The numeric checker covers common numeric forms, selected units, and qualifiers. It does not prove task attribution or understand every scientific notation. PDF text extraction can split or reorder table text. Measurement suggestions are candidates for review, not asserted facts.
- Some maps can contain disconnected components. One additional link stage may leave them disconnected. The overview exposes the count.
- WebLLM hardware support and full local inference have not had broad live coverage. Gemini adapter behavior is unit-tested with a stub, not a live cloud call.
- There is no OCR, DOCX layout reconstruction, real-world expert-rated quality dataset, automatic semantic truth checking, or guaranteed fit for every large map.
- Existing vendor bundle warnings for large output chunks and a dependency directive are observed during Vite builds. The build succeeds.
- GitHub Pages workflow exists, but a final public deployment and production URL have not been verified.

## Latest recorded verification

As of the latest completed automated run in this workspace:

- `npm test`: 47 unit tests passed.
- `npm run build`: TypeScript check and Vite production build passed.
- Playwright: 12 standard browser tests passed, with 6 optional live tests skipped. A later suite may have changed test counts, so rerun before relying on this count.
- The last clearly completed live paper run, before the separate measurement inspector changes, took about 195 seconds and generated 12 concepts and 19 edges. Its 172 references matched their source blocks. The paper was not rerun after all later measurement-inspector changes.
- The latest live résumé Deep run before this handoff failed with an Ollama HTTP 500 during relationship discovery. A new attempt after the partial card-recovery changes was still running at the point the summary was written. Inspect the current user-facing session or rerun to establish its result.

These are results recorded from prior work, not tests run while writing this guide. Do not update counts or claim that the current live résumé completes without a new run and inspection. The detailed report in `docs/verification.md` contains older counts (including an earlier 44-case run); use the newer 47-unit-test result above only for the recorded final automated run.

## Suggested next work

1. Rerun the supplied résumé in Deep mode after the card-recovery changes. Record exact phase, wall time, card count, edge count, reference validity and any warnings. Diagnose Ollama HTTP 500 from local server logs and request payload size. Avoid guessing the cause.
2. Improve relationship discovery latency and reliability for modest inputs. Consider separating extraction, reducing graph context, and handling model/daemon failure with a clear actionable message. Preserve cancellation.
3. Add a concise status showing that a provider request is still active and let users cancel. There is intentionally no automatic deadline or generation token cap.
4. Add a user review path for skipped or unsupported edge candidates. Don't silently assert invalid relationships.
5. Improve cross-section duplicate detection with safe merge criteria and better global synthesis, backed by varied fictional documents.
6. Expand evaluation fixtures and report semantic review by humans. Include résumés, papers, prose, tables, large documents, malformed provider responses, and distinct units.
7. Check relationship direction, category quality, and numerical attribution in exported graphs. Add regressions for each concrete defect.
8. Assess large graph readability, PDF table extraction, provider support differences, WebLLM live behavior and deployed GitHub Pages behavior.

## Contribution notes

- Do not add document-specific extraction as the main path. Fix general pipeline behavior.
- Keep source quotes and numeric claims tied to the actual referenced block.
- Do not log or commit personal résumé text, provider keys, test artifacts, downloaded models, or local evaluation output.
- Use fictional inputs in new tests unless a user explicitly supplies a local file for a test. Keep local files outside this repository.
- Update `README.md`, `docs/verification.md`, and this guide when a change alters setup, behavior, test counts, or known limitations.
- Before claiming a live model fix, run that model and input through the actual pipeline and inspect the result.
