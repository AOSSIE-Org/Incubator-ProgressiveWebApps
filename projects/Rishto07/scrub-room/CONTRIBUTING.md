# Contributing to ScrubRoom

ScrubRoom follows [AOSSIE's contribution guidelines](https://github.com/AOSSIE-Org/Info/blob/main/CONTRIBUTING.md).

## Workflow
1. Search existing issues before opening a new one.
2. Keep PRs focused, small, and backed by automated tests.
3. Use conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
4. Disclose AI tools used in the PR description and ensure you understand and ran every change.
5. Never commit real credentials, personal transcripts, or build artifacts (`dist/`, `node_modules/`).

## Local Checks Before Submitting
```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```
