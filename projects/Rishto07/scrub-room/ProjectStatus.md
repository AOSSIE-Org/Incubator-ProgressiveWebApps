# Project Status — ScrubRoom

- **Project:** ScrubRoom — Local-First AI Transcript & Screenshot Redaction PWA
- **Author:** `Rishto07`
- **Track:** AOSSIE `Incubator-ProgressiveWebApps` / GSoC 2027 Idea `I1`
- **Live URL:** [https://rishto07.github.io/scrub-room/](https://rishto07.github.io/scrub-room/)
- **PR:** [`AOSSIE-Org/Incubator-ProgressiveWebApps#1`](https://github.com/AOSSIE-Org/Incubator-ProgressiveWebApps/pull/1)
- **Last Updated:** `2027-01-01`

## Completed Features
- Multi-format transcript import (`.txt`, `.md`, JSON, paste, synthetic demo)
- Deterministic Web Worker secret/PII detection (22+ rules) with human review workspace
- Client-side OCR and screenshot redaction workspace
- Five AI review modes: Rules Only (default), Browser NER, Browser LLM, Local Ollama, and opt-in Cloud BYOK (in-memory API key + pre-redacted payload preview + per-call consent)
- Session-consistent pseudonymisation & AOSSIE `prompts/` ZIP export
- Offline-capable static PWA with PNG/SVG icons, SEO/Open Graph/Twitter metadata, Privacy/Terms modals, Share button, Donate link, and AOSSIE logo in footer
- Signed `CAA.md`, 39 redacted prompt logs (`prompts/`), `brand/Brand.md`, and synced `PRIVACY.md` / `SECURITY.md` / `AI_USAGE.md`

## Known Limitations
- Deterministic rules and optional AI models cannot guarantee 100% PII/secret recall; manual review before publishing is required.
- `Cloud BYOK` is mock-tested only (not yet exercised with live paid API keys).
- `Browser LLM` (`Qwen2.5-0.5B-Instruct`) output validator safely rejected 1 unmapped span during local testing.

## Next Milestones (22-Week GSoC 2027 Scope)
1. Independent human peer audit (`audit/`) and security review sign-off.
2. Live community adoption feedback from AOSSIE contributors preparing `prompts/` exports.
3. Expand benchmark datasets, improve contextual NER/LLM precision, and add automated regression CI on upstream PRs.
4. Polish UX accessibility, multi-language OCR support, and contributor onboarding docs.
