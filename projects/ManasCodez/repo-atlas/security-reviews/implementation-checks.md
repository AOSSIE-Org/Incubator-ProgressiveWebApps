# RepoAtlas implementation checks

First-party engineering checks, 2026-12-28. Independent review remains open.

Run `BASE_PATH=/repo-atlas SITE_URL=https://example.github.io/repo-atlas/ npm test` from the project directory. These tests use synthetic provider responses and require no cloud key.

- **Accessibility** — [Chromium tests](../tests/app.spec.ts) exercise keyboard navigation, focus return, responsive layouts and axe checks on selected screens, including Gemini settings and the error state. The assistant send control now has an accessible name for each action.
- **Privacy** — The browser tests check that reviewing the prompt sends no generation request and that a sensitive local answer stays out of conversation history. Model discovery separately contacts the chosen provider. See [data boundaries](../docs/privacy.md) for saved data and deletion.
- **Provider safeguards** — [Unit tests](../tests/safeguards.test.ts) cover Gemini safety outcomes, waiting periods, GitHub quota reset and separate provider origins. Browser tests check that a blocked generation counts toward the cap and the next attempt sends no second POST. Real account quotas, billing and model moderation quality remain unverified.

## Independent review handoff

A reviewer independent of the implementation should record the commit, environment, methods, findings, follow-up owner and retest results for each area.

- [ ] Accessibility — Walk through import, graph exploration, settings, errors and export with a keyboard and screen reader. Check zoom, focus order, announcements and both themes.
- [ ] Privacy — Compare consent screens and the data disclosure with normal provider, storage, export and deletion workflows using synthetic data.
- [ ] Security — Review the documented data boundaries, workspace validation, local provider restrictions, credential handling and offline cache design.

Record the peer review under `audit/` and the security review under `security-reviews/`. Link the reports from the project status before marking the independent checklist item complete.
