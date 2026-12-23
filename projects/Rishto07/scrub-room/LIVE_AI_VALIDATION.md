# Live AI Validation Log — ScrubRoom (Phase 06)

Host hardware: **Windows 11, Intel Core Ultra X7 358H, Intel Arc iGPU, 32 GB RAM, no NVIDIA GPU.**

| Pathway | Model / Endpoint | Status | Actual Evidence |
|---|---|---|---|
| **Deterministic Rules** | 22 local rules (`detection.worker.ts`) | **VERIFIED** | 33/33 unit tests + Benchmark V2/V3 + 8/8 Playwright E2E |
| **Browser NER** | `Xenova/bert-base-NER` (`q8`, ~108 MB, non-LLM classifier) | **IMPLEMENTED BUT NOT LIVE-TESTED** | Requires explicit user consent to download ~108 MB HF weights; unit-tested & UI-verified |
| **Browser LLM** | `onnx-community/Qwen2.5-0.5B-Instruct` (`q4f16`/`q4`, ~390 MB, generative LLM) | **IMPLEMENTED BUT NOT LIVE-TESTED** | Separate `BrowserLlmProvider` (`isGenerativeLLM = true`); unit-tested & UI-verified; download requires explicit consent |
| **Local Ollama** | `http://127.0.0.1:11434` | **BLOCKED (Server not running)** | Executable **not found** at `AppData\Local\Programs\Ollama\ollama.exe` or `C:\Program Files\Ollama\ollama.exe`. **`C:\Users\<user>\.ollama` DOES exist** with cached manifests (`library/phi4-mini/latest`, `library/qwen3-vl/4b`, `mannix/kokoro/82m`), backup dated `20261208-233251`. API returned `Unable to connect`. |
| **Cloud BYOK** | OpenAI (`gpt-4o-mini`) & Gemini (`gemini-2.0-flash`) | **IMPLEMENTED BUT NOT LIVE-TESTED** | Mocked-fetch security tests verify header-only keys & mandatory consent; no live credentials authorized |

## How to Complete Live Ollama Testing (No Model Redownload Needed)
1. Start or restore the Ollama executable pointing to your existing `C:\Users\<user>\.ollama\models` store.
2. Start with CORS allowed for local preview:
   ```powershell
   $env:OLLAMA_ORIGINS="http://127.0.0.1:4173,https://rishto07.github.io"
   ollama serve
   ```
3. In ScrubRoom → **AI Review** → **Local Ollama**, click **Test connection**, select `phi4-mini:latest`, and run review on the synthetic demo transcript.
