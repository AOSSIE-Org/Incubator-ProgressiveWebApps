# Benchmark V2 — Evaluation Report

- **Command:** `npm run benchmark:v2` (`src/core/benchmark_v2.test.ts`)
- **Corpus:** **40 synthetic cases** split evenly into `dev` (20) and `held-out` (20).
- **Groups covered:** API keys (GitHub, Anthropic, Google, Slack, Stripe, JWT), auth headers, cloud URIs, env secrets, nested JSON, multilingual Unicode (Hindi, Japanese), Markdown code fences, prompt-injection attempts, Windows/Unix/dotfile paths, Indian & international phones, PAN/Aadhaar/SSN, IPv4/IPv6, realistic negatives, and **4 contextual-only risks** (person name, confidential project name, customer org, street address).

## Measured Results (Deterministic Baseline Only — `2026-12-23`)

| Split | Cases | TP | FP | FN | Precision | Recall | F1 | Latency |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **`dev`** | 20 | 15 | 1 | 2 | `0.938` | `0.882` | `0.909` | `3.59 ms` |
| **`held-out` (structured only)** | 16 | 10 | 0 | 1 | `1.000` | `0.909` | `0.952` | `0.15 ms` |
| **`held-out` (all, incl. 4 contextual-only)** | 20 | 10 | 0 | 5 | `1.000` | `0.667` | `0.800` | `2.14 ms` |

## Honest Findings & Limitations
- **Why AI matters:** Deterministic rules missed all 4 contextual-only cases (`Priya Deshmukh`, `Project Nightingale`, `Northwind Logistics`, `42 MG Road, Bengaluru`), dropping held-out recall from `0.909` to `0.667`.
- **Untested AI numbers:** Live `Browser NER`, `Ollama`, and `Cloud BYOK` accuracy benchmarks were **not** fabricated because Ollama is not installed on this host, no live cloud credentials were authorised, and downloading ~108 MB HF weights inside automated unit tests was avoided.
- **Next step:** Run interactive live comparison after installing a local Ollama model (e.g. `qwen2.5:7b`) and downloading `Xenova/bert-base-NER` in-browser.
