# Architecture

## Trust boundaries

The static shell handles selection and progress. GitHub metadata identifies a commit. Raw file requests use that immutable revision with a REST blob fallback. Up to four reads run concurrently. A new abort signal separates discovery from selection. ZIP extraction and Babel AST parsing run off the main thread. Cancellation terminates the worker. Source is data throughout. The app never imports a user module or renders source as HTML.

## Canonical graph

Every file has a normalized relative path. A → B means A depends on B. Edges retain the specifier, relationship kind and inclusive 1-based lines in A. Unresolved specifiers have no internal target. Reverse indexes support breadth-first shortest import paths and bounded impact. Module projection aggregates links while retaining the contributing edges. Internal links become visible as files expand. External and missing targets are optional overlays.

## Layout

Svelte Flow displays 190 × 76 cards. A dedicated worker contracts strongly connected components for ELK layered candidates. Automatic mode compares downward and horizontal layers, radial placement and folded or ordinary rows. Scoring penalizes overlap, viewport mismatch, wasted area, category separation, long edges and sampled crossings. The renderer retains original edges. Above 24 groups the overview keeps the largest 18 and key framework modules and collects remaining groups under Other source. The router tries four sides, scores card intersections and shared segments, then rounds orthogonal bends. SVG and PNG share the router. Opening zoom has a 72% floor. Fit all can zoom further out. Card details adapt to scale. Drag positions override calculated coordinates.

## Retrieval and validation

The prompt includes framework and module names, entry and dependency counts and cycle totals. Search gives path and symbol matches more weight than source matches, then includes one-hop neighbours. Tour order starts with available documentation and entry points. Optional AI requests include up to eight files, 50 lines each, capped by a 5,900-byte input budget including instructions. Output is limited to 1,024 tokens. The byte cap is a conservative estimate, not an exact tokenizer. A schema checks each fact separately. Only paths and ranges in the prompt registry can produce source links. Partial recovery makes one local attempt. No model can edit graph records.

A cache digest includes the serialized prompt, version, settings and workspace or commit identity. Fresh analysis creates a new workspace. Model answers are saved only on explicit save. Versioned JSON excludes the answer cache, credentials and derived graph. Local saves with older unlabeled graph records are reanalysed from their stored sources.

## Offline and performance

Build-time inventory includes the shell, policy pages, fonts, local browser inference library, workers and example. The service worker handles scoped GETs only. App cache generations are scoped by registration URL. WebLLM manages model downloads separately. Browser Performance entries cover parsing, graph construction, import, layout and first useful map. Provider results report usage when supplied. The evaluation harness records separate run data.

For WebLLM, each supplied file excerpt is subdivided into numbered blocks of up to six lines. A constrained response chooses a block ID. RepoAtlas looks it up in the request-local registry and revalidates the resulting path and range before displaying a source link. This differs from Ollama and Gemini, which return line fields directly.
