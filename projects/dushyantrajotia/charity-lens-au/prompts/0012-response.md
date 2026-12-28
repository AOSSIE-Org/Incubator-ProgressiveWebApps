# Response 0012 — CodeRabbit Review Fixes

## Fixes Applied

1. **ABN-Scoped Workspace & IndexedDB Safety (`db.ts`, `workspace.svelte.ts`, `types.ts`):**
   - Scoped `ComplianceCheckState`, `VolunteerEntry`, `DonationEntry`, and `GrantEntry` to `charityAbn`, bumped IndexedDB schema to v2 (`id: "${charityAbn}:${ruleId}"`), and migrated legacy records cleanly.
   - Preserved `Local Workspace Profile` charities when replacing open-data records.
   - Added runtime `validateWorkspaceBackup` and atomic single-transaction `importWorkspaceBackup`.
   - Neutralised CSV formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`) in `escapeCsvCell` while keeping numeric values intact.
   - Persisted fallback ABN selection when a previously selected ABN is absent after import.

2. **AI Studio & Service Worker (`client.ts`, `draft/+page.svelte`, `service-worker/index.ts`, `README.md`):**
   - Enforced HTTPS (allowing HTTP only for loopback hosts) on OpenAI-compatible BYOK endpoints.
   - Separated `cloudKeys` per provider and cleared the OpenAI-compatible key on endpoint change.
   - Bound draft completions and captured prompts to the submitted request sequence.
   - Scoped service-worker cache deletion to `charity-lens-au-*` so WebLLM caches remain intact.
   - Clarified `[VERIFY: ...]` wording in `README.md` as prompt instructions.

3. **Australian Domain, Accessibility & UI Polish (`csv-importer.ts`, `seifa.ts`, `compliance.ts`, routes):**
   - Matched official ACNC `Promoting_or_protecting_human_rights` and `Promoting_reconciliation__mutual_respect_and_tolerance` headers.
   - Kept missing SEIFA metrics as `null` and disambiguated shared postcodes / exact LGA names.
   - Added Basic Religious Charity (BRC) exemption toggle in compliance and custom profile forms.
   - Added `workspace.init()` and `setCompliance()` error UI with Retry, keyboard-accessible Restore button + `busy` guard, local calendar date defaults in Ledger, and applicable-only completed count on `/`.
