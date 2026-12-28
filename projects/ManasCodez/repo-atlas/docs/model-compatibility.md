# Optional model providers

All providers use a bounded context assembled after parsing. A request includes numbered excerpts, path and symbol metadata, import names, system instructions and the requested goal. Inspect **Exact request** before generating. Only a user-initiated request contacts the chosen model. Provider settings and keys are memory-only. Retry is manual and cached answers belong to one saved workspace.

## Ollama

Install [Ollama](https://ollama.com/download), start its desktop service or run `ollama serve`, and run `ollama list`. For example, `ollama pull qwen3.5:4b` downloads a model if your machine can accommodate it. Select Ollama, keep `http://localhost:11434` or set an alternative loopback port, then use **Test & list models**. Choose a compatible chat model from the dropdown. Changing the endpoint clears the list.

Discovery uses [GET /api/tags](https://docs.ollama.com/api/tags). Generation uses [POST /api/chat](https://docs.ollama.com/api/chat) with JSON output, one request at a time. Automatic disables thinking for Qwen 3.5 and uses the model default for other families. Explicit choices override this behaviour. Thinking on allows up to 3,072 generated tokens, capped at half the configured context. If the model spends its entire budget before emitting an answer, select Thinking off and retry. Results vary with model, prompt and hardware.

If a terminal connects and your browser cannot, check local network permission and the [Ollama FAQ](https://docs.ollama.com/faq). Set OLLAMA_ORIGINS for the service process to the specific origin, including the port, and restart the service. Use only origins you control. Preserve loopback binding. HTTPS browser policy may still block a local request.

## WebLLM

Use a WebGPU-capable browser with available GPU memory. Select WebLLM and list models. IDs come from the installed [WebLLM catalog](https://webllm.mlc.ai/docs/user/basic_usage.html). The VRAM number is an estimate of memory use, distinct from download size. Allow disk space for weights, model libraries and cache. Loading the first model can take minutes. Increase the timeout before starting. Stopping generation interrupts decoding. Ongoing initialization may still finish. The browser adapter requests one citation per response to bound generation on small models.

## Gemini

Use your own key from Google AI Studio. The app uses the [model list](https://ai.google.dev/api/models) to filter for generateContent and the [generation endpoint](https://ai.google.dev/api/generate-content) with JSON MIME type. Discovery sends a header credential. Review the exact source and choose **Send request to Google** before generation. Usage may cost money. Check account limits and provider terms. Offline mode disables cloud requests. Switching providers never triggers generation.

## Assistant controls

Choose the gear inside RepoAtlas AI to list models or change settings. Local generation requires an explicit send. For Gemini, use Review, inspect the prompt and confirm Send request to Google. Set the context budget for Ollama or Gemini in the settings dialog. Gemini discovery can lower the budget to the provider's reported input limit. Ollama uses the configured budget as num_ctx. Defaults are 8,192 tokens and 180 seconds. The browser adapter uses a separate compact prompt. Streaming Ollama previews are provisional. Stop cancels the request and Retry prepares a fresh request for review.

## Safeguards and limits

Gemini requests set [safety thresholds](https://ai.google.dev/gemini-api/docs/safety-settings) to block medium or higher probability for harassment, hate speech, sexually explicit content and dangerous content. RepoAtlas discards blocked prompts and responses and shows a message. A new cloud send requires review again. Ollama and WebLLM rely on the selected model for general content moderation. All providers share citation checks and a heuristic filter for sensitive text.

In **Model settings → Gemini**, set **Gemini request cap** to a positive whole number to limit generation attempts across models and keys until page reload. Zero disables the local cap. Failed and cancelled sends count once dispatched. Model listing and cache hits do not count. Other tabs and other users can still consume quota. Check [Google AI Studio](https://aistudio.google.com/rate-limit) for actual [project limits](https://ai.google.dev/gemini-api/docs/rate-limits). The cap cannot guarantee a spending limit.

Gemini, Ollama and GitHub requests pause for that origin after HTTP 429. RepoAtlas reads [Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After) in seconds or as an HTTP date, including on 403 and 503 responses. It also respects GitHub's reset time when remaining requests reach zero. If no usable delay is visible on a 429 or exhausted GitHub quota, the pause lasts 60 seconds. Pauses are in memory. Retry manually after the wait. For a throttled GitHub import, you can use a local ZIP instead.
