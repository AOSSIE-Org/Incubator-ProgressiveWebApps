# Privacy Policy & Data Handling — ScrubRoom

ScrubRoom is designed to run **100% locally in your browser**.

## Data Guarantees
- **Memory-only by default:** Imported conversations and detected findings stay in browser RAM and vanish when you close the tab or click *Clear workspace*.
- **Explicit opt-in persistence:** IndexedDB storage (`scrubroom-optin-v1`) is disabled by default and only activates when the user explicitly checks *"Save workspace in browser (IndexedDB)"*.
- **No reverse-map exports:** Pseudonym mappings (`raw value → [TOKEN_001]`) remain strictly in memory during export and are never bundled into exported ZIP or Markdown files.
- **No tracking or telemetry:** Zero analytics, zero advertising, zero cookies, zero third-party runtime fonts, and zero automatic network requests.
- **App-shell-only Service Worker:** `sw.js` caches only static built assets (`index.html`, JS, CSS, icon, manifest). It never caches imported transcripts or generated exports.

## Honest Limitations
- Deterministic regex and format rules **cannot detect every possible secret, personal name, organization-specific identifier, or contextual leak**.
- ScrubRoom does **not** guarantee legal anonymisation or complete PII removal.
- Users must always inspect the sanitised preview before sharing exported files publicly.
