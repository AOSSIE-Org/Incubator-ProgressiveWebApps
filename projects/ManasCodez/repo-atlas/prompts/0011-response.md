Use this prompt in Codex with your current screenshots attached.

```text
You are a senior product designer, staff frontend engineer,
and data visualisation specialist.

Improve the existing RepoAtlas application's UI/UX to make it
feel like a polished, professional developer tool.

Take inspiration from the interaction quality of Linear,
Raycast, GitHub, Vercel, VS Code and Figma's canvas.

Inspect the existing implementation and attached screenshots
before making changes.

Preserve RepoAtlas's identity, logo, teal brand colour,
dark theme, local-first architecture and existing features.

Implement the improvements directly in the existing codebase.
Do not rebuild the application from scratch.

============================================================
1. OVERALL DESIGN DIRECTION
============================================================

The current interface is functional but visually monotonous,
cluttered and lacks a clear information hierarchy.

Improve:

- Typography hierarchy.
- Spacing and alignment.
- Visual contrast.
- Information density.
- Consistent iconography.
- Interactive states.
- Accessibility.
- Responsive behaviour.
- Discoverability of important actions.

Create a cohesive design system using reusable design tokens.

Use subtle borders, restrained shadows, layered surfaces,
consistent corner radii and purposeful colours.

Avoid excessive gradients, glassmorphism, glowing borders,
oversized headings and unnecessary animations.

The application should feel like a serious developer tool.

============================================================
2. LANDING PAGE
============================================================

Refine the existing landing page while preserving its
recognisable visual identity and topographic background.

Current problems:

- Excessive unused vertical space.
- The import section feels unnecessarily large.
- The example repository card lacks visual interest.
- The AI capabilities are not immediately discoverable.
- The hierarchy between primary and secondary actions
  could be improved.

Implement:

- A more balanced hero section.
- Better headline sizing and line spacing.
- A compact, polished repository import panel.
- A clearly dominant Analyse repository button.
- Cleaner secondary actions for ZIP, folder and workspace.
- Collapsible advanced options for branch selection.
- A visually interesting example repository card with a
  small dependency graph preview based on real sample data.
- Improved recent workspace cards.
- A subtle explanation of AI capabilities and local privacy.
- A more compact footer.
- Consistent hover, focus, loading and error states.

Retain the existing topographic artwork and brand identity.

Ensure the primary repository import workflow is visible
without scrolling on common laptop displays.

============================================================
3. WORKSPACE LAYOUT
============================================================

The graph canvas should be the primary focus.

Create a balanced three-panel workspace:

- Left: Repository explorer and navigation.
- Centre: Interactive architecture graph.
- Right: Contextual inspector.

Improve:

- Header height and spacing.
- Repository name presentation.
- Branch and commit badges.
- Search discoverability.
- Save and export actions.
- Resizable and collapsible sidebars.
- Canvas space utilisation.
- Breadcrumb navigation.

Display the repository owner and repository name with
different visual emphasis.

Prevent long repository names from wrapping awkwardly.

Use ellipsis, accessible tooltips and copy actions where
appropriate.

Preserve the visible Back to overview button.

============================================================
4. REDESIGN THE GRAPH CARDS
============================================================

Currently almost every module has the same folder icon,
colour and appearance. This makes the architecture difficult
to understand at a glance.

Introduce semantic colours and meaningful icons for different
architectural categories.

Suggested colour palette:

Pages             Blue       #60A5FA
Components        Purple     #A78BFA
API routes        Orange     #FB923C
Layouts           Indigo     #818CF8
Shared libraries  Cyan       #22D3EE
Stylesheets       Pink       #F472B6
Scripts           Yellow     #FACC15
State             Teal       #2DD4BF
Configuration     Slate      #94A3B8
Documentation     Green      #4ADE80
Tests             Emerald    #34D399
Middleware        Amber      #FBBF24
External packages Muted grey #94A3B8
Unresolved        Red        #F87171

Use these as starting points and adjust for accessibility
and light-mode contrast.

Each module card should contain:

- A category-specific Lucide icon.
- A subtle tinted icon container.
- A clear module name.
- File count.
- Compact language indicators.
- A subtle category-coloured accent.
- A discoverable affordance for opening the module.

Example:

┌──────────────────────────────────┐
│  [icon]  API Routes          ↗   │
│                                  │
│  6 files                         │
│  JavaScript · TypeScript         │
└──────────────────────────────────┘

Individual file cards should contain:

- File-type-specific icon.
- Meaningful display name.
- Original path in smaller monospace text.
- Language indicator.
- Entry point indicator when verified.
- Relevant dependency information where useful.

Avoid repeating identical filenames and paths as two
identical lines of text.

Do not overload cards with badges or unnecessary information.

Implement distinct visual states for:

- Default.
- Hovered.
- Selected.
- Connected.
- Dimmed.
- Search result.
- Impact analysis.
- Unresolved dependency.
- External dependency.

Use subtle colour-tinted surfaces and borders.

Avoid fully saturated card backgrounds.

Ensure card dimensions adapt to content and remain consistent
with the graph layout engine.

============================================================
5. IMPROVE DEPENDENCY LINKS AND ARROWS
============================================================

The current dependency lines are predominantly grey and
difficult to trace.

Introduce meaningful edge colours based on relationship type.

Suggested mapping:

Static imports         Soft blue
Re-exports             Indigo
Dynamic imports        Purple
HTTP requests          Orange
Framework conventions  Teal
HTML script references Yellow
Stylesheet references  Pink
Page navigation        Cyan
External dependencies  Muted grey
Unresolved references  Red

Use a combination of colour, line style, labels and arrowheads
so relationships remain understandable without colour.

Implement:

- Smooth orthogonal or intelligently curved routing.
- Clearly visible directional arrowheads.
- Improved connection handles.
- Reduced unnecessary crossings.
- Edge routing around card boundaries.
- Separate lanes for overlapping connections.
- Proper handling of bidirectional dependencies.
- Readable aggregated dependency count badges.
- Collision detection between labels and links.
- Larger invisible hit areas for selecting edges.

Aggregated edges containing multiple relationship types must
communicate their mixed nature accurately.

Do not assign a misleading single relationship type.

When hovering over an edge:

- Highlight the complete connection.
- Highlight both connected cards.
- Subtly dim unrelated elements.
- Show a compact contextual tooltip near the pointer.
- Display source, target, relationship type and reference count.

Remove the current long horizontal tooltip that stretches
across the upper canvas.

When hovering over a card:

- Highlight its direct dependencies and dependents.
- Clearly distinguish incoming and outgoing connections.
- Keep the graph stable and avoid layout changes.

When clicking an edge:

- Open the relationship inspector.
- Show the exact references and source evidence.

Keep the graph visually calm when nothing is selected.

Avoid constantly animated edges.

============================================================
6. IMPROVE GRAPH LAYOUT
============================================================

Improve the automatic layout to make the architecture easier
to understand.

The current graph sometimes looks like an arbitrary grid.

Use the actual dependency structure to determine placement.

Where supported by the repository, communicate relationships
such as:

Entry points
     ↓
Pages and layouts
     ↓
Components and application logic
     ↓
API routes and shared services
     ↓
Utilities and data access

Do not enforce this hierarchy when the source code indicates
a different architecture.

Improve:

- Horizontal and vertical space utilisation.
- Connected module placement.
- Graph centring.
- Initial zoom.
- Node separation.
- Edge crossing reduction.
- Disconnected module placement.
- Large repository readability.

Group disconnected configuration, documentation and test
modules thoughtfully without inventing dependencies.

Keep the existing architecture overview, module exploration
and individual file exploration.

Add a compact, collapsible graph legend explaining colours,
icons, arrows and relationship styles.

Consider a minimap for large graphs, with a toggle to hide it.

Keep the floating graph toolbar compact and organised.

============================================================
7. COMPLETELY REORGANISE THE RIGHT-SIDE INSPECTOR
============================================================

THIS IS THE HIGHEST PRIORITY.

The current right-side inspector is extremely cluttered.
It presents long lists, repeated information, oversized
repository names and too much information simultaneously.

The Explain with AI button is currently buried at the bottom.

Move Explain with AI to the TOP of the inspector.

It must remain visible and accessible without scrolling,
regardless of the amount of information being displayed.

Create a sticky inspector header containing:

- Context-specific title.
- Close button.
- Prominent Explain with AI button with a Sparkles icon.

Use the following information hierarchy.

ARCHITECTURE INSPECTOR

┌─────────────────────────────────┐
│ Architecture                 ×  │
│                                 │
│ ✨ Explain with AI              │
├─────────────────────────────────┤
│ Repository name                 │
│ owner / repository              │
│                                 │
│ 100 Files    60 Links    11 Mods│
├─────────────────────────────────┤
│ Overview   Modules   Dependencies│
├─────────────────────────────────┤
│                                 │
│ Frameworks                      │
│ [Next.js] [React] [Vite]        │
│                                 │
│ Languages                       │
│ ● TypeScript              42%   │
│ ● JavaScript              31%   │
│ ● CSS                     17%   │
│ + 3 more                        │
│                                 │
│ Entry points                14 ›│
│ API endpoints                6 ›│
│ Circular dependencies        2 ›│
│ Unresolved references        3 ›│
└─────────────────────────────────┘

This wireframe is conceptual. Refine it to fit the actual
available width.

Use tabs or another compact navigation pattern for:

- Overview.
- Modules.
- Dependencies.

Keep Overview selected by default.

OVERVIEW TAB

Display:

- Compact repository information.
- File, module and relationship statistics.
- Framework chips.
- Language distribution bar.
- Entry point count.
- API endpoint count.
- Circular dependency count.
- Unresolved dependency count.

Calculate language percentages from actual imported data.
Clearly indicate whether percentages represent file count
or source bytes.

MODULES TAB

Display:

- Searchable module list.
- Category-specific icons and colours.
- Right-aligned file counts.
- Compact clickable rows.
- Optional sorting by name or size.
- Click to focus or open a module.

DEPENDENCIES TAB

Display:

- Resolved dependencies.
- External dependencies.
- Unresolved dependencies.
- Circular dependencies.
- Relationship-type filters.
- Searchable dependency list.
- Expandable source evidence.

Do not display hundreds of dependencies simultaneously.

Use progressive disclosure, pagination or virtualised lists.

Move explanatory graph text into the graph legend or
contextual help.

Remove unnecessary permanent instructional paragraphs.

============================================================
8. CONTEXT-AWARE INSPECTOR
============================================================

The inspector must change intelligently according to the
selected graph element.

MODULE SELECTED

Show:

- Module icon and name.
- Explain with AI at the top.
- File count.
- Language distribution.
- Internal dependencies.
- Incoming and outgoing relationships.
- Searchable file list.
- Collapsible dependency sections.

FILE SELECTED

Show:

- File icon and name.
- Explain with AI at the top.
- Original path with copy action.
- Open source button.
- Bookmark action.
- Explore impact action.
- Language.
- Verified entry point status.
- Functions and exports.
- Dependencies and dependents.

RELATIONSHIP SELECTED

Show:

- Source → Target.
- Explain with AI at the top.
- Relationship type.
- Resolution status.
- Number of source references.
- Exact source file.
- Line numbers.
- Syntax-highlighted source excerpt.
- Jump to source button.

Only show information relevant to the current selection.

Keep secondary information collapsed by default.

Ensure switching selections resets the inspector's scroll
position appropriately.

============================================================
9. IMPROVE THE AI EXPERIENCE
============================================================

Make AI a first-class feature of RepoAtlas.

Use a prominent but tasteful teal Explain with AI button
with a Sparkles icon.

Keep the button at the top of every inspector context.

The action should automatically understand whether the user
has selected a repository, module, file or relationship.

Improve the AI response presentation with:

- Structured headings.
- Concise summaries.
- Expandable detailed explanations.
- Clickable source citations.
- Syntax-highlighted code.
- Clear distinction between verified facts and AI suggestions.
- Model name and generation status.
- Loading, cancellation, retry and error states.

Avoid displaying large walls of text.

Preserve existing Ollama, WebLLM and Gemini integration.

Keep the single model-selection dropdown.

Do not automatically send repository contents to an AI
provider.

Preserve explicit user consent, local-first behaviour and
existing citation validation.

Never present AI-generated claims as verified parser facts.

============================================================
10. IMPROVE THE LEFT SIDEBAR
============================================================

Make the sidebar feel like a modern IDE explorer.

Implement:

- Compact navigation rows.
- Clear active navigation state.
- A dedicated file and module search field.
- Consistent category-specific icons.
- Subtle indentation and tree guides.
- Expandable and collapsible folders.
- Right-aligned file counts.
- Clear selected file highlighting.
- Better separation between navigation and repository files.

Reduce redundant text.

Keep model settings, theme toggle and help accessible at
the bottom.

Ensure independently scrollable content.

============================================================
11. RESPONSIVE DESIGN AND INTERACTIONS
============================================================

Optimise the application for:

- 1920 × 1080 desktop.
- 1440 × 900 laptop.
- 1366 × 768 laptop.
- 1024 × 768 tablet.
- 390 × 844 mobile.
- 360px narrow mobile screens.

On smaller screens:

- Collapse sidebars automatically.
- Use drawers or bottom sheets for inspectors.
- Keep Explain with AI visible.
- Preserve graph navigation and touch gestures.
- Prevent horizontal page overflow.
- Keep important controls reachable.

Use subtle transitions between 120ms and 220ms.

Respect prefers-reduced-motion.

Ensure keyboard navigation, visible focus states, accessible
tooltips, adequate contrast and touch-friendly controls.

Support both dark and light themes properly.

============================================================
12. TECHNICAL CONSTRAINTS
============================================================

Preserve the existing stack:

- SvelteKit.
- Svelte 5.
- TypeScript.
- Tailwind CSS.
- Svelte Flow.
- ELK.js.
- Lucide icons.
- IndexedDB.
- Static deployment.
- Offline PWA support.

Inspect the existing components before editing, particularly:

- Welcome.svelte
- Workspace.svelte
- Map.svelte
- Card.svelte
- Connection.svelte
- Inspector.svelte
- Models.svelte
- Source.svelte
- layout.ts
- routing.ts
- graph.ts
- brand/theme.css
- brand/colors.ts

Centralise reusable styles, colour mappings and visual tokens
within the existing branding system.

Preserve the canonical dependency graph.

Do not fabricate relationships, statistics, framework
detections or repository information for visual purposes.

Preserve existing parser accuracy and source evidence.

Do not introduce a backend.

Avoid unnecessary dependencies.

Follow the existing AGENTS.md and AOSSIE project requirements.

============================================================
13. TESTING AND VISUAL VERIFICATION
============================================================

Test the redesigned interface using:

1. The bundled Pocket Notes example.
2. Testing-the-best/Shudh-India.
3. A real Next.js App Router repository.
4. RepoAtlas's own repository.
5. A large repository containing at least 100 files.
6. A repository containing disconnected modules.
7. A repository with long filenames and repository names.

Verify:

- Card readability at different zoom levels.
- Edge colours and arrow visibility.
- Edge and label collisions.
- Sidebar overflow.
- Inspector information hierarchy.
- Explain with AI visibility without scrolling.
- Inspector tabs and navigation.
- Source evidence accuracy.
- Dark and light themes.
- Keyboard accessibility.
- Mobile usability.
- Graph performance.
- Existing import, export and save workflows.

Run the existing tests and add regression tests for the
new interactions.

Run npm test.

Inspect actual browser screenshots at desktop and mobile
resolutions.

Do not declare the redesign complete based solely on a
successful build.

Resolve visual problems found during browser inspection.

Update screenshots, README.md, AGENTS.md and Brand.md where
appropriate.

============================================================
14. FINAL EXPECTATION
============================================================

The finished application should feel like a mature,
professional, open-source repository intelligence platform.

A first-time user should immediately understand:

- What the repository contains.
- Which modules are important.
- How different modules communicate.
- What each colour and connection means.
- Where to inspect exact source evidence.
- How to ask AI for an explanation.
- How to navigate back to the overview.

Prioritise implementation in this order:

1. Right-side inspector decluttering.
2. Explain with AI visibility and accessibility.
3. Graph card design and semantic colours.
4. Dependency link readability and routing.
5. Graph layout and interaction.
6. Left sidebar and workspace navigation.
7. Landing page refinement.
8. Responsive design and accessibility.

Do not stop after providing a design proposal or
implementation plan.

Implement the improvements, run the application, inspect
the actual rendered UI, fix discovered issues and provide
before-and-after screenshots with the final summary.
```
