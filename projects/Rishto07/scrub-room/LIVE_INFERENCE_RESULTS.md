# Live Inference Results — ScrubRoom (Phase 07: Sentinel Omega)

Host: **Windows 11, Intel Core Ultra X7 358H, Intel Arc B390 iGPU (`17.8 GiB` reported), 32 GB RAM, no NVIDIA GPU.**

## 1. Local LLM — **xOllama (`0.40.22-xollama.1`) + `phi4-mini:latest`** (**LIVE-VERIFIED**)

- **Binary located:** `C:\Users\<user>\AppData\Local\Programs\xOllama\xollama.exe` (standard `ollama.exe` is **not** installed).
- **Default API endpoint:** **`http://127.0.0.1:22434`** (uses existing `C:\Users\<user>\.ollama\models`, 14 blobs / `5.6 GB`).
- **Cached models returned by `GET /api/tags`:**
  - `phi4-mini:latest` (`2,376.4 MB`)
  - `qwen3-vl:4b` (`3,182.0 MB`)
  - `mannix/kokoro:82m` (`180.8 MB`)
- **Hardware diagnostic discovered:** Default Vulkan backend (`opencoti-llamafile-0.10.5-c14-win-x86_64.llamafile.exe --gpu vulkan`) terminated with **`exit status 256` / `signal 11 during the device probe`** on the Intel Arc B390 driver (`500 Internal Server Error`).
- **Working configuration:** Starting `xollama serve` with `OLLAMA_VULKAN=false` and `OLLAMA_IGPU_ENABLE=0` (and `options.num_gpu = 0`) succeeded cleanly on CPU!
- **Real `POST http://127.0.0.1:22434/api/chat` result (synthetic contextual PII):**
  - **HTTP:** `200 OK`, `done_reason=stop`, `eval_count=82`
  - **Latency (cold model load + inference):** **`12,654 ms`** (~12.7s)
  - **Raw JSON returned:**
    ```json
    {"findings":[{"messageId":"m1","quote":"Our VP Priya Deshmukh approved the acquisition. Customer Northwind Logistics requested a refund. Do not leak Project Nightingale timelines. Ship laptop to 42 MG Road, Bengaluru.","category":"person|organization|location","reason":"Names and locations mentioned in the quote are sensitive information that should not be disclosed.","confidence":"high"}]}
    ```
- **Honest Quality Finding:** `phi4-mini:latest` produced valid JSON and identified the sensitive sentence with **zero hallucinated text**, **but**:
  1. It merged 4 entities into one sentence-level quote instead of splitting individual spans.
  2. It returned a pipe-joined category `"person|organization|location"` (which `normalizeCategory()` safely maps to `contextual_secret` without crashing).
- **ScrubRoom Fix Applied:** Added `http://127.0.0.1:22434` & `http://localhost:22434` to `index.html` CSP `connect-src` and added `Ollama (:11434)` / `xOllama (:22434)` quick-preset buttons inside `AIReviewPanel.tsx`.

## 2. Browser NER (`Xenova/bert-base-NER`, ~108 MB)
- **Status:** **IMPLEMENTED & COMPONENT-TESTED; NOT LIVE-DOWNLOADED** (requires explicit human download consent in browser).

## 3. Browser LLM (`onnx-community/Qwen2.5-0.5B-Instruct`, ~390 MB)
- **Status:** **IMPLEMENTED & COMPONENT-TESTED; NOT LIVE-DOWNLOADED** (requires explicit human download consent in browser).

## 4. Cloud BYOK (OpenAI & Google Gemini)
- **Status:** **IMPLEMENTED & MOCK-TESTED; BLOCKED FOR LIVE TEST** (no user-authorized live API keys provided).
