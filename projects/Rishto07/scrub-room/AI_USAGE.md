# AI Usage Disclosure — ScrubRoom

Following [AOSSIE's AI Policy](https://github.com/AOSSIE-Org/Info/blob/main/CONTRIBUTING.md#using-ai):

- **AI-assisted development:** ScrubRoom's implementation, test authoring, security remediation, and documentation were developed interactively with Antigravity (Gemini coding assistant).
- **Human verification & accountability:** All code, tests, and documentation are reviewed, run locally, and owned by the human contributor (`Rishto07`) for upstream PR submission.
- **Prompt history:** 39 redacted chronological prompt/response files (`0001-prompt.md` – `0039-prompt.md`) are archived under [`prompts/`](prompts/README.md).
- **Original implementation:** All detectors, importers, exporters, and UI components in ScrubRoom are original implementations (zero copied VEIL source).
- **Runtime AI modes (opt-in only):** Default load and deterministic redaction run 100% locally with zero AI/network calls. Optional user-triggered modes include:
  - **Browser NER** (`@huggingface/transformers`, `Xenova/bert-base-NER`, opt-in download)
  - **Browser LLM** (`@huggingface/transformers`, `onnx-community/Qwen2.5-0.5B-Instruct`, opt-in download)
  - **Local Ollama** (`127.0.0.1` / `localhost` validated endpoints)
  - **Cloud BYOK** (OpenAI / Gemini; in-memory key only, deterministic pre-redaction, payload preview + per-call user consent)
