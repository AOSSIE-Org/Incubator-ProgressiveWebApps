# Privacy Policy & Data Handling — ScrubRoom

ScrubRoom is designed to run **locally in your browser by default**.

## Data Guarantees
- **Memory-only by default:** Imported conversations and detected findings stay in browser RAM and vanish when you close the tab or click *Clear workspace*.
- **Explicit opt-in persistence (plaintext local):** IndexedDB storage (`scrubroom-optin-v1`) is **off by default**. When enabled, your transcript and review decisions are stored in **plaintext** inside this browser's local profile (no fake auto-key encryption is used). Redundant `findings[].value` fields are stripped before saving.
- **Automatic deletion:** Turning off the persistence toggle **or** clicking *Clear workspace* automatically deletes the saved `scrubroom-optin-v1` IndexedDB database.
- **No reverse-map exports:** Pseudonym mappings (`raw value → [TOKEN_001]`) remain strictly in memory during export and are never bundled into exported ZIP or Markdown files.
- **No tracking or telemetry:** Zero analytics, zero advertising, zero cookies, zero third-party runtime fonts, and **zero automatic network requests on default load and deterministic redaction**.
- **User-triggered network features only:** Optional local Ollama (`127.0.0.1` / `localhost`), Cloud BYOK (OpenAI / Gemini, requiring your API key and per-request payload consent), Browser NER/LLM weight downloads (Hugging Face / jsDelivr), and first-run OCR language downloads (jsDelivr / Tessdata) make network requests **only when you explicitly activate them**. See `SECURITY.md` for the full origin table.
- **App-shell-only Service Worker:** `sw.js` caches only static built assets (`index.html`, JS, CSS, icons, manifest). It never caches imported transcripts or generated exports.

## Honest Limitations
- Deterministic regex and format rules **cannot detect every possible secret, personal name, organization-specific identifier, or contextual leak**.
- ScrubRoom does **not** guarantee legal anonymisation or complete PII removal.
- Users must always inspect the sanitised preview (and any residual warnings) before sharing exported files publicly.
