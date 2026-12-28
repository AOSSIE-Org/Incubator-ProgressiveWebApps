Improve the existing RepoAtlas implementation without rebuilding
the application or changing its current visual identity.

The current repository overview has several problems:

1. Multiple nodes display identical names such as page.jsx
   and route.js.
2. Individual files and aggregated directories appear at the
   same architectural level.
3. Next.js route entry points are not being detected.
4. API route nodes appear disconnected.
5. The overview does not communicate the application's actual
   architectural organisation.
6. Some dependency edges overlap or intersect other cards.

Implement the following improvements.

FRAMEWORK DETECTION

Detect frameworks using package.json, configuration files,
folder structure and conventional source filenames.

Prioritise Next.js App Router, React, Vite, Express and SvelteKit.

For Next.js, recognise pages, layouts, route handlers, middleware,
dynamic routes and route groups.

Identify multiple framework entry points where applicable.

NODE NAMING

Generate meaningful, unique display names from file paths and
framework conventions.

For example:

src/app/dashboard/page.jsx -> Dashboard
src/app/shop/page.jsx -> Shop
src/app/api/chat/route.js -> /api/chat

Preserve the original source path beneath the display name
and inside the inspector.

Do not invent file purposes where the source does not establish
them.

GRAPH HIERARCHY

Implement three distinct levels of exploration:

1. Architecture overview.
2. Module-level exploration.
3. Individual file exploration.

The architecture overview should aggregate meaningful modules
such as pages, API routes, components, shared libraries,
configuration and documentation when present.

Calculate actual groups from repository contents.

Show aggregated dependency counts between modules.

Selecting a module should expand its files and internal edges.

Preserve the canonical file dependency graph separately from
the aggregated visual representation.

DEPENDENCY DETECTION

Inspect the current parser and determine why API route nodes
appear disconnected.

Implement framework-aware HTTP endpoint resolution for static
fetch calls and other reliably recognisable request patterns.

Resolve known endpoint strings to corresponding local route
handlers.

Distinguish:

- Static imports.
- Re-exports.
- Dynamic imports.
- HTTP endpoint references.
- Framework-convention relationships.
- AI-inferred relationships.

Preserve exact source locations and evidence for detected edges.

Do not fabricate edges to make the graph look connected.

LAYOUT

Improve automatic layout using module boundaries, horizontal
space utilisation, measured node dimensions, edge crossings
and graph density.

Use suitable connection handles and edge routing to reduce
unnecessary intersections.

Keep the initial overview readable and avoid showing every
file simultaneously in large repositories.

INSPECTOR

Improve the architecture inspector to display:

- Detected frameworks.
- Languages.
- Major modules.
- Recognised entry points.
- API endpoints.
- Resolved and unresolved dependencies.
- Circular dependencies where present.

Fix long repository-name wrapping.

AI INTEGRATION

Use the deterministic repository analysis as context for
AI explanations.

Validate all AI-generated file references against the imported
repository.

Keep AI suggestions clearly distinguishable from verified
parser-generated facts.

Do not introduce a backend.

TESTING

Test the improvements using real Next.js fixture repositories.

Specifically test repeated page.jsx and route.js filenames,
route groups, path aliases, dynamic routes, HTTP endpoint
references, module aggregation and disconnected files.

Inspect actual desktop and mobile browser renderings.

Run existing tests, add regression tests and resolve discovered
issues before considering the work complete.

Update README.md and AGENTS.md to document implemented
behaviour, supported conventions and remaining limitations.

Prioritise accurate source analysis and meaningful architecture
representation over decorative changes.
