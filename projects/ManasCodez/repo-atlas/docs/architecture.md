# Architecture

## Trust boundaries

The static shell handles selection and progress. GitHub metadata identifies a commit. Raw file requests use that immutable revision with a REST blob fallback. Up to four reads run concurrently. A new abort signal separates discovery from selection. ZIP extraction and Babel AST parsing run off the main thread. Cancellation terminates the worker. Source is data throughout. The app never imports a user module or renders source as HTML.

## Canonical graph

Every file has a normalized relative path. A → B means A depends on B. Edges retain the specifier, relationship kind and inclusive 1-based lines in A. Unresolved specifiers have no internal target. Reverse indexes support breadth-first shortest import paths and bounded impact. Module projection aggregates links while retaining the contributing edges. Internal links become visible as files expand. External and missing targets are optional overlays.

## Layout

Svelte Flow displays 202 × 88 cards. A dedicated worker contracts strongly connected components for ELK layered candidates. Automatic mode compares downward and horizontal layers, radial placement and folded or ordinary rows. Scoring penalizes overlap, viewport mismatch, wasted area, category separation, long edges and sampled crossings. The renderer retains original edges. Above 24 groups the overview keeps the largest 18 and key framework modules and collects remaining groups under Other source. The router tries four sides, scores card intersections and shared segments, then rounds orthogonal bends. SVG and PNG share the router. The canvas places counts along available segments, checking nearby cards and earlier badges. This is a bounded heuristic. Opening zoom has a 72% floor, reduced to 63% below 450 pixels of canvas width. Fit all can zoom further out. Card details adapt to scale. Drag positions override calculated coordinates.

## Retrieval and validation

The assistant sends a graph snapshot to a dedicated retrieval worker on first use. Its index caches case-folded ten-line blocks, path and symbol metadata for the current workspace. A question selects a task template. Ranking combines text matches, selected paths, entry points, documentation, tests, previous citations and one-hop dependencies. Selected edges boost their source blocks. Targeted file questions can narrow candidates to the strongest matching function. Impact uses up to twelve selected roots and four incoming hops. Navigation links are excluded.

The prompt groups up to 32 ranked excerpts in source order per file. Each line is limited to 400 characters. A conservative estimate uses two UTF-8 bytes per available token after reserving 1,280 tokens for generation and overhead, with a 48,000-byte ceiling. The default output limit is 1,024 tokens. Explicit Ollama thinking mode allows up to 3,072 within half the context. WebLLM uses smaller six-line citations. These estimates cannot replace model-specific tokenization.

The assistant resolves evidence IDs against the request's registry. The legacy adapter accepts only ranges contained in a supplied excerpt. Invalid items are discarded separately. Ollama can stream provisional sentences. Only completed validated results can trigger source navigation. Highlighting projects the cited files and up to six direct neighbours, retaining actual edges. The order of model explanations does not establish runtime execution.

A cache digest includes the serialized prompt, version, settings and workspace or commit identity. Fresh analysis creates a new workspace. Model answers are saved only on explicit save. Versioned JSON excludes the answer cache, credentials and derived graph. Local saves with older unlabeled graph records are reanalysed from their stored sources.

## Offline and performance

Build-time inventory includes the shell, policy pages, fonts, local browser inference library, workers and example. The service worker handles scoped GETs only. App cache generations are scoped by registration URL. WebLLM manages model downloads separately. Browser Performance entries cover parsing, graph construction, import, layout and first useful map. Provider results report usage when supplied. The evaluation harness records separate run data.

For WebLLM, each supplied file excerpt is subdivided into numbered blocks of up to six lines. A constrained response chooses a block ID. RepoAtlas looks it up in the request-local registry and revalidates the resulting path and range before displaying a source link. This differs from Ollama and Gemini, which return line fields directly.
