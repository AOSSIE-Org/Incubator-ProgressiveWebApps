# ScrubRoom — Independent Human Security Review Package

**Project:** ScrubRoom (`projects/Rishto07/scrub-room/` in `AOSSIE-Org/Incubator-ProgressiveWebApps`)

**Branch / Reference Commit:** `fix/remediation-p0-p2` · `60d518c`

**Status:** **PENDING HUMAN REVIEW** (`AUDIT-01` and `AUDIT-02` are **NOT** passed)

> [!IMPORTANT]
> Existing files [`scrubroom-review.md`](scrubroom-review.md) and [`scrubroom_remediations.md`](scrubroom_remediations.md) are **AI-assisted** engineering reviews. They do **not** satisfy AOSSIE's independent human peer-audit requirements (`AUDIT-01`, `AUDIT-02`).

## AOSSIE Requirement Definitions (`Info/ProjectRequirements.md:87-88`)
- **`AUDIT-01` (Release):** *"At least one peer has used every feature, inspected the code and reported the findings."*
- **`AUDIT-02` (Release):** *"The peer's audit report and your remediation report are in an `audit` folder."*

## Review Purpose & Scope
This package gives an independent AOSSIE reviewer everything needed to verify ScrubRoom's privacy, security, and correctness claims directly against source code and executable tests—using **synthetic data only**.

Out of scope for this package: external vendor infrastructure (OpenAI, Gemini, Hugging Face, jsDelivr, Tessdata, GitHub Pages CDN) and live third-party model weights.

## Package Contents
1. [`threat-model-review.md`](threat-model-review.md) — Assets, trust boundaries, threats, assumptions, residual risks.
2. [`security-checklist.md`](security-checklist.md) — Verification questions across all 8 priority areas.
3. [`reproduction-guide.md`](reproduction-guide.md) — Exact setup, test, E2E, and AOSSIE checker commands.
4. [`evidence-index.md`](evidence-index.md) — Claims mapped to exact files, lines, tests, and known doc mismatches.
5. [`review-results-template.md`](review-results-template.md) — Blank independent reviewer report (do not pre-fill).

## Reviewer Instructions
1. Follow [`reproduction-guide.md`](reproduction-guide.md) on a clean checkout of commit `60d518c`.
2. Exercise every feature with **synthetic data only** (never paste real keys, tokens, or PII).
3. Inspect the actual source files listed in [`evidence-index.md`](evidence-index.md)—do not treat passing tests as proof of complete security.
4. Record findings in a copy of [`review-results-template.md`](review-results-template.md). Per AOSSIE rules, share non-exploitable reports publicly on Discord first; report exposed user vulnerabilities privately to maintainers.
5. Once remediated, the peer report and remediation report go into `audit/` (not `security-reviews/`) to satisfy `AUDIT-02`.
