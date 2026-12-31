# ScrubRoom

A privacy-first, local-only Progressive Web App that helps developers prepare AI coding conversations for safe public sharing and open-source contributions.

```text
IMPORT → DETECT → REVIEW → REDACT → VALIDATE → EXPORT
```

## Features (Phase 04)

- **Multi-format import:** Paste plain text, load a synthetic demo, drag-and-drop or upload `.txt`, `.md`, or documented JSON (`[{ role, content }]` or `{ messages: [...] }`).
- **Deterministic local detection (Web Worker):** Detects private key blocks, cloud/DB connection URIs, API keys/tokens (GitHub, OpenAI/Anthropic, AWS, Google, Slack, Stripe, JWT), auth headers, env secret assignments, email addresses, international & Indian phone numbers, PAN/SSN/Aadhaar patterns, IPv4/IPv6 addresses, and user-specific Windows/Unix paths.
- **Human review workspace:** 3-pane desktop layout + responsive mobile drawer, inline clickable highlights, accept/reject individual findings, accept by category, manual redaction from text selection, undo/redo, search/filter, keyboard shortcuts (`[`, `]`, `a`, `r`, `Ctrl+Z`, `Ctrl+Y`), light/dark themes.
- **Session-consistent pseudonymisation:** Repeated identical values map to stable placeholders (`[EMAIL_001]`, `[SECRET_001]`, `[CREDENTIAL_001]`). Reverse maps remain strictly in RAM and are never exported.
- **AOSSIE `prompts/` ZIP export:** Generates `prompts/0001-prompt.md`, `prompts/0002-response.md`, etc. with ordering validation, missing-response warnings, ZIP integrity re-verification, and sanitised Markdown export.
- **Offline PWA:** Pre-caches the entire static app shell via service worker (`vite.config.ts` build-time manifest injection). Never caches imported user documents.

## Stack Choice (Incubator Deviation Note)

AOSSIE's incubator README prefers SvelteKit static adapter as a non-binding preference. **ScrubRoom** uses **React 19 + strict TypeScript + Vite + Tailwind CSS v4** to leverage accessible React testing tooling (`vitest`, `jsdom`, `@axe-core/playwright`), rapid contributor familiarity, and zero-backend static builds (`base: './'` for GitHub Pages subdirectories).

## Live Demo

- **GitHub Pages (CI-deployed mirror):** [https://rishto07.github.io/scrub-room/](https://rishto07.github.io/scrub-room/)
- **Standalone deployment mirror:** [https://github.com/Rishto07/scrub-room](https://github.com/Rishto07/scrub-room)

## Screenshots (Local Playwright Capture)

- Desktop Import: `screenshots/desktop-import.png`
- Desktop Review: `screenshots/desktop-review.png`
- Desktop Export: `screenshots/desktop-export.png`
- Desktop AI Panel: `screenshots/desktop-ai-panel.png`
- Desktop Live xOllama: `screenshots/desktop-xollama-live.png`
- Desktop Live OCR: `screenshots/desktop-ocr-live.png`
- Desktop Live Browser NER: `screenshots/desktop-ner-live-fixed.png`
- Desktop Live Browser LLM: `screenshots/desktop-llm-live.png`
- Desktop Screenshots Workspace: `screenshots/desktop-screenshots.png`
- Mobile Import: `screenshots/mobile-import.png`
- Mobile Review: `screenshots/mobile-review.png`
- Mobile AI Panel: `screenshots/mobile-ai-panel.png`
- Mobile Screenshots Workspace: `screenshots/mobile-screenshots.png`

## Run Locally

```bash
npm install
npm run dev          # local dev server
npm run typecheck    # strict tsc --noEmit
npm run lint         # eslint .
npm test             # vitest unit, integration & synthetic benchmark
npm run build        # production static build in dist/
npm run test:e2e     # Playwright desktop + mobile + axe + offline tests
```

## License & Submission Status

- Licensed under **GPL-3.0-only** to match `AOSSIE-Org/Incubator-ProgressiveWebApps`.
- **Submission status:** Signed `CAA.md` (`Rishto07`, `2026-12-23`), 39 redacted chronological `prompts/` files, lowercase project directory (`projects/Rishto07/scrub-room/`), `brand/` guidelines, AI-assisted `security-reviews/`, and live GitHub Pages deployment are complete. Demo video attachment and independent human peer audit (`AUDIT-01` / `AUDIT-02`) are pending.
- **Share & Support Buttons:** Native Web Share API / clipboard Share is used (zero extra dependencies, zero automatic network requests). `@aossie-org/social-share-button` v1.2.0 was audited (MIT, zero runtime deps, zero `fetch`/cookie/storage calls) and can be adopted once desired; `SupportUsButton` (`WEB-11`) is deferred pending mentor clarification.
- **Historical Reports:** Earlier phase engineering notes are preserved under `docs/archive/`.
