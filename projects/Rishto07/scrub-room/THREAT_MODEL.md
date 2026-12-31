# Threat Model — ScrubRoom

| Threat | Mitigation | Residual Risk / Honest Limit |
|---|---|---|
| **Prompt injection in imported transcript** | Transcript wrapped in `<UNTRUSTED_TRANSCRIPT>` delimiters; system prompt ignores embedded instructions; strict JSON parsing & verbatim quote matching | Clever injections could still induce false negatives in LLM suggestions; deterministic layer remains unaffected |
| **Hallucinated / malformed AI findings** | `parseAndValidateLLMOutput()` verifies exact substring match against `message.content` and valid `messageId`; rejects invalid entries | Cannot guarantee semantic correctness of valid quoted spans |
| **Cross-site scripting (XSS)** | React text nodes only (zero `dangerouslySetInnerHTML`); allowlist CSP in `index.html:8` | `frame-ancestors` requires HTTP headers unavailable on GitHub Pages; `'unsafe-inline'` allowed for styles |
| **Credential leakage (Cloud BYOK)** | API keys held strictly in RAM; header-only transmission; never persisted, logged, or exported; payload pre-redacted deterministically | User-typed key exists in browser memory while tab is open |
| **Unapproved network / silent fallback** | `CloudByokProvider` throws `CONSENT_REQUIRED` without `userConfirmedPayload: true`; `OllamaProvider` enforces localhost-only endpoints | Browser extensions can still inspect page DOM; external origins are documented in `SECURITY.md` |
| **Model & OCR supply-chain surface** | Dynamic import keeps `transformers.web-*.js`, ONNX `.wasm`, and `tesseract.js` out of initial precache; explicit user click before fetching | Weights/assets are fetched from Hugging Face, jsDelivr, and Tessdata CDNs at user request |
| **Plaintext opt-in IndexedDB storage** | Off by default (memory-only); redundant `findings[].value` stripped before save; disabling persistence or clicking *Clear workspace* deletes `scrubroom-optin-v1` | While enabled, saved transcript text sits in plaintext inside the local browser profile |
| **Service Worker caching mistakes** | `public/sw.js` caches only allowlisted app-shell static assets; `navigate`-only HTML fallback | Browser HTTP cache rules still apply |
| **Stale AI findings after edit** | `markMessageAIFindingsStale()` flags AI findings as `STALE` immediately on text edit | Reviewer must re-run AI scan after major edits |
| **Maliciously large inputs** | 5 MB text import cap, 15 MB / 8192px image cap, 250k char scan cap per message, 5k findings cap | Very large transcripts still consume browser RAM |
| **Export archive traversal/leak** | Strict filename allowlist `/^prompts\/\d{4}-(prompt|response|system|message)\.md$/`; reverse maps never exported; residual `high` & `medium` warnings | Rejected/missed items remain if user overrides export warnings |
