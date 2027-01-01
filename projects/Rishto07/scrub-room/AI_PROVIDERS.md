# AI Providers — ScrubRoom (Phase 05)

ScrubRoom keeps **deterministic rules (22 rules, 10 categories)** as the offline default foundation and adds **three optional AI provider pathways** via `src/core/aiProvider.ts`.

| Provider | File | Model / Type | Runtime | Status |
|---|---|---|---|---|
| **Browser-Local NER** | `src/core/providers/browserProvider.ts` | `Xenova/bert-base-NER` (~108 MB quantized `q8` — **NER classifier, NOT a generative LLM**) | `@huggingface/transformers` (ONNX Runtime Web, WebGPU with WASM fallback) | Implemented & unit-tested; requires explicit download consent (no auto-download) |
| **Local Ollama** | `src/core/providers/ollamaProvider.ts` | User-installed Ollama models (`GET /api/tags`, `POST /api/chat`) | HTTP localhost only (`127.0.0.1` / `localhost` / `[::1]`) | Implemented & unit-tested with mocked fetch; **not live-tested** (Ollama not installed on audit host) |
| **Cloud BYOK** | `src/core/providers/cloudProvider.ts` | OpenAI (`gpt-4o-mini`) & Google Gemini (`gemini-2.0-flash`) | Direct HTTPS from browser with header-based API key | Implemented & unit-tested with mocked fetch; **not live-tested** (no live credentials used) |

## Non-Negotiable Safety Guarantees
1. **No silent fallback:** If a local provider fails, ScrubRoom **never** automatically retries with a cloud API.
2. **Explicit cloud consent:** Every cloud call requires `userConfirmedPayload: true`, shows destination host + byte size + pre-redacted inspectable payload preview.
3. **API key containment:** Keys stay strictly in browser RAM (`useState`), sent only in HTTP headers (`Authorization: Bearer` / `x-goog-api-key`), never in URLs, logs, exports, or storage.
4. **Strict output validation:** `parseAndValidateLLMOutput()` rejects malformed JSON, invalid `messageId`s, and hallucinated/non-verbatim substrings.
5. **Human review always required:** AI findings are **always** added with `status: 'pending'` and marked `STALE` after message edits.

## Local Ollama Browser CORS Setup
When using a static web origin (e.g. GitHub Pages or `localhost:4173`), Ollama must explicitly allow the origin via `OLLAMA_ORIGINS`:
```powershell
$env:OLLAMA_ORIGINS="http://127.0.0.1:4173,https://<your-username>.github.io"
ollama serve
```
*Do not disable browser security flags.*
