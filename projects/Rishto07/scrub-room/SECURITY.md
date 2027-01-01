# Security Model & Reporting — ScrubRoom

## Threat Model & Mitigations
- **Untrusted imported transcripts:** All content is rendered exclusively via React text nodes (no `dangerouslySetInnerHTML`, no `eval`, no script execution).
- **Content Security Policy (`index.html:8`):**
  ScrubRoom enforces the following `<meta http-equiv="Content-Security-Policy">` policy (verbatim):

  ```text
  default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; worker-src 'self' blob: https://cdn.jsdelivr.net; connect-src 'self' http://127.0.0.1:11434 http://localhost:11434 http://127.0.0.1:22434 http://localhost:22434 https://api.openai.com https://generativelanguage.googleapis.com https://huggingface.co https://cdn-lfs.huggingface.co https://cdn-lfs-us-1.huggingface.co https://cas-bridge.xethub.hf.co https://*.hf.co https://cdn.jsdelivr.net https://tessdata.projectnaptha.com; object-src 'none'; base-uri 'self'; form-action 'self';
  ```

  *(Note: `frame-ancestors 'none'` cannot be enforced via `<meta>` tag on GitHub Pages. `upgrade-insecure-requests` is intentionally omitted because it could rewrite `http://127.0.0.1:11434` local Ollama requests to `https://` and break local AI review.)*

### External Origins & Triggers

| Origin / Directive | Automatic on Load? | User Trigger | Receives User Content? |
|---|---|---|---|
| `'self'` | Yes (static app shell) | App load / offline SW | No |
| `http://127.0.0.1:11434`, `http://localhost:11434`, `22434` | **No** | User clicks local Ollama check/analyze | Yes (localhost only; never leaves device) |
| `https://api.openai.com` | **No** | User selects OpenAI BYOK, enters key, and approves payload consent | Yes (explicit consent required per call) |
| `https://generativelanguage.googleapis.com` | **No** | User selects Gemini BYOK, enters key, and approves payload consent | Yes (explicit consent required per call) |
| `https://huggingface.co`, `https://cdn-lfs.huggingface.co`, `https://cdn-lfs-us-1.huggingface.co`, `https://cas-bridge.xethub.hf.co`, `https://*.hf.co` | **No** | User clicks Browser NER / Browser LLM download | No (GET model weights only) |
| `https://cdn.jsdelivr.net` (`script-src`, `worker-src`, `connect-src`) | **No** | User clicks OCR or Browser AI model loader | No (GET WASM/worker assets only) |
| `https://tessdata.projectnaptha.com` | **No** | User clicks *Run Offline OCR* (first run) | No (GET `eng.traineddata` only) |

- **Opt-in local persistence (`IndexedDB`):** Disabled by default (memory-only). When enabled, data is saved in **plaintext** inside the browser's `scrubroom-optin-v1` database (no auto-key encryption). Redundant `findings[].value` fields are stripped before persistence and recomputed from message slices on load. Disabling persistence or clicking *Clear workspace* automatically deletes the persisted IndexedDB database.
- **File & scan limits:** Imports are capped at `5 MB`; images are capped at `15 MB` and `8192px`; per-message scanning is capped at `250,000` characters and `5,000` total findings.
- **ReDoS hygiene:** Detector patterns avoid nested unbounded quantifiers.
- **Export allowlist:** `buildAossieZipBytes()` only accepts paths matching `/^prompts\/\d{4}-(prompt|response|system|message)\.md$/`.
- **No sensitive console logging:** Finding previews shown in the UI are masked (`abc••••xy`).

## Reporting Vulnerabilities
Please report security issues responsibly through the repository maintainers' public contact instructions on GitHub or AOSSIE's security process. Do not post real leaked credentials in public issues.
