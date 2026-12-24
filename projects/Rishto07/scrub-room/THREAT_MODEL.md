# Threat Model — ScrubRoom (Phase 05)

| Threat | Mitigation | Residual Risk / Honest Limit |
|---|---|---|
| **Prompt injection in imported transcript** | Transcript wrapped in `<UNTRUSTED_TRANSCRIPT>` delimiters; system prompt ignores embedded instructions; strict JSON parsing & verbatim quote matching | Clever injections could still induce false negatives in LLM suggestions; deterministic layer remains unaffected |
| **Hallucinated / malformed AI findings** | `parseAndValidateLLMOutput()` verifies exact substring match against `message.content` and valid `messageId`; rejects invalid entries | Cannot guarantee semantic correctness of valid quoted spans |
| **Cross-site scripting (XSS)** | React text nodes only (zero `dangerouslySetInnerHTML`); strict CSP in `index.html` | `frame-ancestors` requires HTTP headers when hosted |
| **Credential leakage (Cloud BYOK)** | API keys held strictly in RAM; header-only transmission; never persisted, logged, or exported; payload pre-redacted deterministically | User-typed key exists in browser memory while tab is open |
| **Unapproved network / silent fallback** | `CloudByokProvider` throws `CONSENT_REQUIRED` without `userConfirmedPayload: true`; `OllamaProvider` enforces localhost-only endpoints | Browser extensions can still inspect page DOM |
| **Model supply-chain & cache bloat** | Dynamic import keeps `transformers.web-*.js` & ONNX `.wasm` out of initial precache; explicit consent before downloading ~108 MB weights; cache delete button included | Weights are fetched from Hugging Face CDN at user request |
| **Service Worker caching mistakes** | `public/sw.js` caches only allowlisted app-shell static assets; `navigate`-only HTML fallback | Browser HTTP cache rules still apply |
| **Stale AI findings after edit** | `markMessageAIFindingsStale()` flags AI findings as `STALE` immediately on text edit | Reviewer must re-run AI scan after major edits |
| **Maliciously large inputs** | 5 MB import cap, 250k char scan cap per message, 5k findings cap | Very large transcripts still use browser RAM |
| **Export archive traversal/leak** | Strict filename allowlist `/^prompts\/\d{4}-(prompt|response|system|message)\.md$/`; reverse maps never exported | Rejected/missed items could remain if user overrides warning |
