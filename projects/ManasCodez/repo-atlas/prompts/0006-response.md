Updated RepoAtlas in place, preserving its visual identity and static frontend. The overview now shows modules and counts, with drill-down to files and their immediate dependencies. The inspector lists frameworks, languages, entry points, API handlers, unresolved references and cycles.

The old parser only followed module references. It now also links supported literal HTTP requests to matching local handlers and labels layout conventions separately. AI claims stay outside the dependency graph and citations are checked against supplied excerpts.

Verified 35 unit tests, 16 Chromium tests, 96.17% TypeScript core line coverage and a clean production build. Inspected desktop and mobile screenshots. Live GitHub, Ollama and online and offline WebLLM passed. Checked pinned Commerce and Postgres auth starter revisions. Both left one stylesheet import unresolved. Updated README.md, AGENTS.md and the architecture and testing notes.

Computed URLs, rewrites and Express runtime routing remain outside static resolution. Dense maps can still have crossings. Gemini was tested with mocks only.
