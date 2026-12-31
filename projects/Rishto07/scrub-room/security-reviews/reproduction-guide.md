# Reproduction Guide — ScrubRoom Security Review (`60d518c`)

## Prerequisites
- Node.js 22+ (local audit ran on Node v26.5.1) and npm
- Python 3.10+ (for AOSSIE `check_project.py` only; stdlib only)
- Git
- **Synthetic data only** — never test with real API keys, tokens, emails, or screenshots.

## 1. Checkout & Install

> **Important:** Reference commit `60d518c` (branch `fix/remediation-p0-p2`) is currently **local-only** and has **not** been pushed to upstream GitHub. Do not expect `git clone` of upstream to contain `60d518c` yet.

**Local verification (author / existing checkout):**
```bash
git checkout 60d518c   # local branch fix/remediation-p0-p2
cd projects/Rishto07/scrub-room
npm ci
```

**External reviewers (once shared):**
Use the actual shared PR branch, commit, or patch bundle provided when the review is requested, then install inside `projects/Rishto07/scrub-room/`:
```bash
cd projects/Rishto07/scrub-room
npm ci
```

## 2. Automated Verification Commands
```bash
npm run typecheck   # tsc --noEmit (expected exit 0)
npm run lint        # eslint . (expected exit 0)
npm test            # vitest run (11 files, 51 tests)
npm run build       # tsc --noEmit && vite build (dist/)
npm run test:e2e    # Playwright desktop + mobile Chromium (18 tests)
```

> **Note:** On Windows, `npm run test:e2e` starts `vite preview` on `http://127.0.0.1:4173`. Running `e2e/scrubroom.spec.ts` also re-writes screenshot PNGs in `screenshots/`—check `git status` afterward if you want a clean tree.

## 3. Specific Benchmark Commands
```bash
npm run benchmark      # v1 per-category synthetic baseline
npm run benchmark:v2   # v2 dev vs held-out baseline
npm run benchmark:v3   # v3 structured + OCR noise + contextual blind spots
```

## 4. AOSSIE Official Project Checker
From the repo root (with `AOSSIE-Org/Info/ProjectRequirements.md` local or reachable online):
```bash
python /path/to/AOSSIE-Org/.skills/plugins/contributor/skills/aossie-project-check/scripts/check_project.py \
  --path projects/Rishto07/scrub-room \
  --requirements /path/to/Info/ProjectRequirements.md \
  --types web \
  --status incubating
```
*(Optional: add `--url https://rishto07.github.io/scrub-room/` once deployed updates are live.)*

## 5. Manual Browser Spot-Checks
1. Open DevTools → **Network** → reload `/` → confirm zero external requests.
2. Open **Privacy settings** → confirm IndexedDB toggle is **OFF**.
3. Enable persistence → import synthetic text (`sk_test_FAKE_DEMO_123456`, `alex@example.test`) → inspect DevTools → **Application → IndexedDB → `scrubroom-optin-v1`** → confirm `findings[0]` has **no** `value` property.
4. Open a second tab on the same origin → disable persistence in Tab 1 → observe cooperative close or honest blocked warning.
5. In **Screenshots**, upload a synthetic JPEG with EXIF metadata (e.g., created locally) → draw opaque mask → **Export image** → inspect output bytes for absent EXIF/GPS tags.
6. In **Export**, reject a `medium`-confidence env secret (`MY_APP_SECRET=fakeValue123456`) → verify both the `residual medium` badge and warning line appear.
