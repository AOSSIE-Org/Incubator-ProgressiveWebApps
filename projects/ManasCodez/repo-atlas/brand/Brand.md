# RepoAtlas identity

The triangular navigation mark links three source nodes. Use logo.svg at 16 px or larger with clear space around it. For monochrome reproduce the paths and circles in a single contrasting color. Run `node scripts/icons.mjs` to regenerate static app icons and the social preview. The 512 px image also serves as the maskable icon.

The dark palette uses ink #eef3fa, background #0c1118 and accent #42debf. The light palette uses #142033, #f4f8fb and #007461. theme.css defines the application tokens and locally bundled Inter Variable. Paths and source use the system monospace stack. colors.ts defines graph category accents. Icons, category labels and inspector text provide redundant cues. info.css styles the standalone information pages.

Keep teal for primary actions and selection. Use category accents on icons, a narrow card edge and a subtle surface tint. Pair language segments with names and percentages. In colors.ts, strokes maps reference kinds to a palette key and SVG dash pattern. Solid lines represent ordinary imports and resource loads. Long dashes indicate HTTP, dotted lines indicate conventions and a neutral dash-dot line indicates mixed references. Keep direction arrows, counts, the legend and evidence available in both themes.

RepoAtlas AI uses the workspace panel surface with a teal Sparkles icon, blue scope and citation text, and the primary action in the bottom composer. Keep the header and composer outside the scrollable thread. Reserve muted metadata for context and generation details. Graph traces reuse the existing selection outline, category colours and edge patterns.

## Link preview

Run `npm ci`, `npx playwright install chromium` and `node scripts/icons.mjs` from the project directory. The generator renders preview.html using local Inter and logo.svg. Its four arrows show a subset of direct imports from Pocket Notes in src/lib/example.ts. Inspect static/1200.png at full size and thumbnail size after edits.
