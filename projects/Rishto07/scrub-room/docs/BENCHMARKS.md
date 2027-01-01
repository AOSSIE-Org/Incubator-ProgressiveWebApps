# ScrubRoom Synthetic Benchmarks

All numbers below are **measured locally on 100% synthetic/fake data** via Vitest (zero real credentials or user transcripts).

## Reproduce Locally

```bash
npm test
# Runs all benchmark suites:
#   src/core/benchmark_30.test.ts   (30-case suite + OCR dark/light check)
#   src/core/benchmark_v2.test.ts   (dev vs held-out deterministic baseline)
#   src/core/benchmark_v3.test.ts   (structured + OCR-noisy + contextual)
```

## 30-Case Synthetic Suite (`src/core/benchmark_30.test.ts`)

Covers `.env` dumps, `curl` / HTTP auth headers, URL query tokens, Windows/macOS/Linux paths, private keys, PAN/SSN identifiers, JSON configs, IPv4/IPv6, and 6 negative/false-positive control cases (`YOUR_API_KEY_HERE`, `example.com`, `node v20.11.1`, `127.0.0.1`, `changeme`, commit SHA).

| Metric | Measured Value |
|---|---|
| Cases | `30` (24 positive, 6 negative controls) |
| True Positives (TP) | `24` |
| False Positives (FP) | `0` |
| False Negatives (FN) | `1` |
| **Precision** | **`1.000`** |
| **Recall** | **`0.960`** |
| **F1 Score** | **`0.980`** |
| Total Duration | `3.18 ms` |
| **Latency (per 10 KB)** | **`20.35 ms / 10 KB`** |
| OCR Dark-Mode Inversion | `true` (luminance < 110) |
| OCR Light-Mode Inversion | `false` |
| OCR Bounding-Box Recall | `2 / 2` (`100%`) with exact 2× scale-back |

## Existing Held-Out Baselines (Same Test Run)

| Suite | Subset | Precision | Recall | F1 |
|---|---|---|---|---|
| `benchmark_v2.test.ts` | Dev (`20` cases) | `0.938` | `0.882` | `0.909` |
| `benchmark_v2.test.ts` | Held-Out Structured (`16` cases) | `1.000` | `0.909` | `0.952` |
| `benchmark_v2.test.ts` | Held-Out All (`20` cases, incl. contextual) | `1.000` | `0.667` | `0.800` |
| `benchmark_v3.test.ts` | Held-Out Structured (`7` cases) | `1.000` | `1.000` | `1.000` |
| `benchmark_v3.test.ts` | Held-Out All (`10` cases, incl. contextual) | `1.000` | `0.556` | `0.714` |
