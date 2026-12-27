import type { MLCEngine } from "@mlc-ai/web-llm";
export const providers = [
  {
    label: "Browser AI · WebLLM",
    model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    hint: "Qwen 2.5 runs on your device. Requires WebGPU and a large first download (roughly 1 GB).",
  },
  {
    label: "Local · Ollama",
    model: "qwen3:8b",
    hint: "Uses Ollama on localhost:11434. Allow this site’s origin in Ollama and use an installed model.",
  },
  {
    label: "Cloud · Gemini",
    model: "gemini-2.5-flash",
    hint: "Sends input to Google. Provider fees may apply. Your key stays in memory until reload.",
  },
];
let engine: MLCEngine | undefined;
import { system } from "./prompts";
import type { Provider } from "./schema";
export function provider(
  i: number,
  model: string,
  key: string,
  progress: (s: string) => void,
): Provider {
  return async ({ prompt, schema, temperature, signal }) => {
    if (!i) {
      if (!("gpu" in navigator))
        throw Error("WebGPU is unavailable. Choose Ollama or Gemini.");
      const { MLCEngine } = await import("@mlc-ai/web-llm");
      signal.throwIfAborted();
      if (!engine) {
        const instance = new MLCEngine({
          initProgressCallback: (r) => progress(r.text),
        });
        const cancel = () => instance.interruptGenerate();
        signal.addEventListener("abort", cancel);
        try {
          await instance.reload(model);
          signal.throwIfAborted();
          engine = instance;
        } finally {
          signal.removeEventListener("abort", cancel);
        }
      }

      const stop = () => engine?.interruptGenerate();
      signal.addEventListener("abort", stop);
      try {
        return (
          (
            await engine.chat.completions.create({
              messages: [
                { role: "system", content: system },
                { role: "user", content: prompt },
              ],
              temperature,
            })
          ).choices[0].message.content || ""
        );
      } finally {
        signal.removeEventListener("abort", stop);
      }
    }
    if (i === 2 && !key.trim()) throw Error("Enter a Gemini key to continue.");
    if (!/^[a-z0-9._:-]+$/i.test(model))
      throw Error("Enter a valid model name.");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (i === 2) headers["x-goog-api-key"] = key.trim();
    const response = await fetch(
      i === 1
        ? "http://localhost:11434/api/generate"
        : "https://generativelanguage.googleapis.com/v1beta/models/" +
            model +
            ":generateContent",
      {
        signal,
        method: "POST",
        headers,
        body: JSON.stringify(
          i === 1
            ? {
                model,
                prompt,
                stream: false,
                format: schema,
                system,
                ...(/^qwen3:/i.test(model) ? { think: false } : {}),
                options: { temperature, num_ctx: 8192, num_predict: -1 },
              }
            : {
                systemInstruction: { parts: [{ text: system }] },
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                  temperature,
                  responseMimeType: "application/json",
                },
              },
        ),
      },
    ).catch(() => {
      throw Error(
        "Connection failed. Check your provider, network and browser permissions.",
      );
    });
    if (!response.ok)
      throw Error(
        "Provider error " +
          response.status +
          ". Check the model, permissions and quota.",
      );
    const body = await response.json();
    if (
      (i === 1 && body.done_reason === "length") ||
      (i === 2 && body.candidates?.[0]?.finishReason === "MAX_TOKENS")
    )
      throw Error(
        "The provider stopped before finishing its response. Try a shorter document or a different model.",
      );
    return String(
      i === 1 ? body.response : body.candidates?.[0]?.content?.parts?.[0]?.text,
    );
  };
}
