# Response 0006 — Offline Sample CSVs, Demo Scenario Loader & AOSSIE Final Checklist

## Changes Made

1. Added `src/lib/au/sample-csv.ts` and `src/lib/au/sample-csv.spec.ts` providing valid-checksum sample ACNC and ABS SEIFA CSV downloads plus a 1-click demo workspace scenario (`loadDemoScenario()`).
2. Updated `src/routes/data/+page.svelte` with:
   - Clear notice regarding the `data.gov.au` and `abs.gov.au` scheduled maintenance window until 9am 4 January 2027 AEDT, with links to `acnc.gov.au` and `publicdata.au`.
   - Offline **Download Sample ACNC CSV** and **Download Sample SEIFA CSV** buttons so CSV importing can be tested end-to-end immediately.
   - **Load Demo Ledger & Grants** button to populate sample compliance, volunteer, donation, and grant records in one click.
