```text
Act as a senior developer-tools engineer and product designer. Implement a source-grounded RepoAtlas AI assistant in the existing SvelteKit app. Preserve the graph, visual identity, browser-only architecture, supported providers, offline workflows and single model dropdown. Read AGENTS.md and inspect src/lib/ai.ts, Models.svelte, Inspector.svelte, Workspace.svelte and Map.svelte first. Deliver working code, tests and screenshots.

1. Build this panel

┌──────────────────────────────────────────┐
│ ✦ RepoAtlas AI                    ⚙  ×  │
│ ● qwen3:8b · Local                      │
├──────────────────────────────────────────┤
│ Understanding this repository            │
│                                          │
│ This application allows customers to     │
│ browse menus and track their orders...   │
│                                          │
│ ▾ How it works                           │
│ ▸ Architecture decisions                 │
│ ▸ Important files                        │
│ ▸ Potential improvements                 │
│ ▸ Suggested contributions                │
│                                          │
│ [ Highlight on graph ]                   │
│                                          │
│ 6 source references ↗                    │
├──────────────────────────────────────────┤
│ Suggested questions                      │
│ [ How does this work? ]                  │
│ [ Where should I start? ]                │
│ [ What could break? ]                    │
│ [ Find a contribution ]                  │
│                                          │
│ ┌──────────────────────────────────────┐ │
│ │ Ask anything about this repo...   ↑ │ │
│ └──────────────────────────────────────┘ │
└──────────────────────────────────────────┘

Use the existing right inspector area on desktop and a full-height sheet on mobile. Keep Explain with AI pinned at the top of the normal inspector. Open the assistant with the current selection clearly identified. Preserve graph position, selection and inspector tab on close. Keep the header and composer visible, scroll the answer independently and collapse suggestions when space is tight. Use live model, provider, scope, answer and citation data. The mockup is illustrative.

Put provider, endpoint, model, timeout and thinking controls behind the gear. Put timings, token usage and rejected citations under Generation details. Preserve exact request preview, explicit consent and cancellation. Never send code automatically on selection. Support keyboard navigation, Escape, focus restoration, loading, stop, retry, missing model and insufficient evidence states.

2. Explain behaviour and help contributors act

Lead with a plain-language answer to the user's actual question. For repository onboarding, explain the product, trace one representative workflow and give an ordered reading path. For a module, explain responsibilities, collaboration and boundaries. For a file, identify triggers, inputs, state changes, outputs, callers and side effects. For an arrow, explain the actual dependency and what crosses it. Distinguish imports, page navigation, HTTP, styling and framework conventions. A static reference alone cannot prove runtime order. Report architectural intent only when documented. Label inferred trade-offs.

For “What could break?” identify direct consumers, plausible downstream effects and concrete checks. For “Find a contribution” propose one evidence-backed task with difficulty, affected files, steps and a testable completion criterion. Avoid generic advice. For focused questions show only relevant sections. Keep source excerpts collapsed under the explanation.

3. Retrieve the code that answers the question

Replace first-lines-only sampling with graph-guided retrieval. Rank relevant symbols, handlers, call sites, routes, matching CSS selectors, tests and documentation using the question, selection and recent follow-ups. Retrieve line-numbered windows around matches across files. Deduplicate, reserve output space and adapt to the configured model budget. Keep small local models usable. Expose gaps when evidence is incomplete. Treat repository text as untrusted data.

Ask the model for a short synthesis, meaningful steps, evidence IDs and explicitly labelled hypotheses or recommendations. Resolve IDs to real paths and line ranges from the current repository revision. Validate file mentions, symbols and graph targets. Reject unsupported references, keep valid findings and explain gaps if no useful answer survives. Never use raw source lines as answer headings. Keep AI output separate from the canonical graph.

4. Connect answers to the map

Make citations open highlighted source. Highlight on graph should focus referenced nodes and verified edges, expanding relevant modules as needed. Let users step through supported flows, clear highlights and restore their previous view. Never invent edges. Keep follow-ups scoped to the active repository and revision. Show which selection a follow-up refers to. Clear stale context on repository changes.

5. Prove the answers are useful

Test with Pocket Notes, Shudh-India, a Next.js App Router project, RepoAtlas itself and a 100+ file fixture. Include logic below line 50, missing evidence, fabricated references, mixed edge types, cancellation and graph restoration. For a stylesheet question, trace a matching selector to the affected element and suggest a visual check. If only a link tag is available, state what remains unknown. For a user action, trace the handler to an observable result with citations. A paraphrase of a tag, import or filename fails.

Run npm test, inspect desktop and mobile renderings in both themes and exercise a real local model when available. Show before-and-after answers to the same question with their citations. Distinguish mocked tests from live results. Update README.md and AGENTS.md. Report limitations and any checks you could not run.
```
