# Evaluation protocol

The architecture regression suite uses a local 17-file App Router project with three pages, three handlers, aliases and a disconnected endpoint. For the separate network check, run `node --import tsx scripts/next-fixtures.ts`. The pinned Commerce revision produced 71 files, 9 entries and 128 resolved references. The Postgres auth starter produced 19 files, 7 entries and 16 resolved references. Both resolved the layout stylesheet with zero unresolved references. Neither had a detected literal call to its handler. The local fixture exercises those calls.

The live Chromium suite imports [Shudh-India at 2c95a6e](https://github.com/Testing-the-best/Shudh-India/tree/2c95a6e80173c999809053ea231513125b5b8d0d). Its seven HTML pages reference seven scripts and eight stylesheet resources across seven distinct CSS files. Eighteen page links bring the total to 33 resolved references. The test opens track.html and checks both stylesheets and its script.

Run `npm test` for deterministic fixtures and UI tests. Run `npm run live` separately with network access, a built site and Ollama running. Set OLLAMA_MODEL to a locally installed model supporting the thinking switch. The suite imports the public is-number repository and generates an answer from Pocket Notes through loopback. The live WebGPU test `npm run webllm` downloads model data into a temporary browser profile and repeats generation after an offline reload. WEB_MODEL overrides its model ID.

## Comparing providers

```sh
npm run evaluate -- Ollama qwen3.5:4b theme
npm run evaluate -- Ollama qwen3.5:4b search
```

Use the same fixture and machine when comparing installed Qwen3 4B, 8B or Qwen3.5 4B, 9B variants. Check the local tags before running. For a paid request explicitly choose Gemini, a model listed by your account and one of the fixture names. Supply GEMINI_API_KEY in the process environment. This submits the bundled example and synthetic goal to Google. No application key is provided.

The CLI writes one Markdown and one JSON file per run under ignored evaluation.local/. Compare latency, usage where available, whether the expected path appeared in the first three search results and whether the model cited it. Divide completed runs by total runs and rejected items by total items. Report repairs and invented paths separately. No automatic retries are used. Browser inference uses a different, excerpt-based schema and is tested separately.

For semantic scoring have two people read each cited line and mark each claim supported, contradicted or insufficient. Record whether the interpretation clearly states uncertainty. Resolve disagreements with a maintainer. Keep raw ratings separate from structural validity. No human ratings have been collected.

## Observed local run

On 2026-12-27 a single Ollama qwen3.5:4b run on macOS arm64 with 16 GiB RAM completed the theme case in 10,019 ms including about 2,527 ms loading. Temperature was 0, thinking was off, context was 8,192 and maximum output 1,024. The service reported 752 input and 243 output tokens. The expected path appeared in the top three and in the response. Three citations passed, with zero invalid paths, repairs or retries. See [machine-readable result](ollama-theme.json).

The answer correctly located the default in src/state/theme.ts and the dataset assignment in src/ui/list.ts. Its inference that the startup sequence ensures a dark theme is stronger than the evidence. A stored preference can override the default. This is a review observation by the coding assistant. One sample cannot establish general accuracy or rank models.

## Browser verification

The production preview passed live GitHub import for jonschlinkert/is-number and live loopback generation on the bundled example using qwen3.5:4b. A separate command-line fetch at commit 98e8ff1da1a89f93d1397a24d7413ed15421c139 parsed seven eligible files without warnings.

Chromium reported a non-fallback Metal 3 adapter. Qwen2.5-0.5B-Instruct-q4f16_1-MLC initially returned invalid JSON or rejected ranges with the general schema. The browser provider now chooses an excerpt ID from a bounded list. A subsequent live run on src/state/theme.ts returned a valid answer online in 41,134 ms, then another in 10,050 ms after an offline reload and creation of a fresh sample workspace. The browser reported 243 input and 79 output tokens on each request. These are observations on one machine, including model initialization. Semantic accuracy is ungraded.

Gemini has mocked transport and header tests only. No cloud credential was read and no source was submitted to Google.

## Reproducing browser checks

Use `npx playwright install chromium` or supply CHROMIUM_PATH. The config also recognizes a pre-installed Chromium build on macOS arm64. The four application screenshots in this folder double as baselines. Review diffs under test-results/ and use `npm run e2e -- --update-snapshots` only for intentional changes. System fonts and rendering may differ by OS. The deterministic suite does not fetch model weights.

## Workspace checks

The built-site suite exercises Pocket Notes from 360 × 780 through 1920 × 1080, including the light theme, the tablet layout and the mobile inspector. It also imports local RepoAtlas source with a long path and a generated 100-file module. These are Chromium viewport tests. The live suite separately checks the pinned Commerce overview and Shudh-India resource evidence.

## Assistant comparison

See [the paired Ollama study](assistant-study.md) for the actual prompts, answers, excerpt coverage, timings and review notes. Use `OLLAMA_MODEL=qwen3:8b npm run live` after building to capture the assistant in both themes at six viewport sizes. The live suite uses public GitHub fixtures and sends Pocket Notes to loopback Ollama. The deterministic browser tests use mock providers.

The assistant passed the loopback browser test with qwen3:8b and a separate WebLLM run with Qwen2.5-0.5B-Instruct-q4f16_1-MLC online and after an offline reload. The [full graph](ai-flow.png) and [first step](ai-step.png) show the same real Pocket Notes response. The first step links only to README.md. It describes more than the README alone supports, an example of a plausible statement that needs additional source review.

## Single-file Ollama check

On the Pocket Notes notes.ts file alone, qwen3.5:4b consumed 1,024 output tokens with model-default thinking and returned no answer text. The question “How does this work?” with Automatic returned four validated items in 329 tokens. The original Portfolio request was not replayed.
