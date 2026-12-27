import { afterEach, expect, test, vi } from "vitest";
import { provider } from "./providers";
import { system } from "./prompts";
import { type Request } from "./schema";

afterEach(() => vi.unstubAllGlobals());
const request: Request = {
  stage: "Overview",
  prompt: "Read this",
  schema: { type: "object" },
  temperature: 0.1,
  signal: new AbortController().signal,
};
test("providers isolate credentials and use the shared system prompt", async () => {
  const fetcher = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      response: "{}",
      candidates: [{ content: { parts: [{ text: "{}" }] } }],
    }),
  });
  vi.stubGlobal("fetch", fetcher);
  const key = "unit-test-only";
  for (const [i, model] of [
    [2, "gemini-2.5-flash"],
    [1, "qwen3:8b"],
  ] as const) {
    expect(await provider(i, model, key, () => {})(request)).toBe("{}");
  }
  const [[url, cloud], local] = fetcher.mock.calls;
  expect(url).not.toContain(key);
  expect(cloud.headers["x-goog-api-key"]).toBe(key);
  expect(cloud.body).not.toContain(key);
  expect(JSON.parse(cloud.body).generationConfig).not.toHaveProperty(
    "maxOutputTokens",
  );
  expect(JSON.parse(cloud.body).systemInstruction.parts[0].text).toBe(system);
  expect(JSON.stringify(local)).not.toContain(key);
  expect(JSON.parse(local[1].body)).toMatchObject({
    system,
    model: "qwen3:8b",
    think: false,
    format: request.schema,
    options: { num_ctx: 8192, num_predict: -1 },
  });
});
test("reject unsupported browser hardware or missing cloud key before sending input", async () => {
  vi.stubGlobal("navigator", {});
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  await expect(provider(0, "browser", "", () => {})(request)).rejects.toThrow(
    "WebGPU",
  );
  await expect(provider(2, "cloud", "", () => {})(request)).rejects.toThrow(
    "key",
  );
  expect(fetcher).not.toHaveBeenCalled();
});
