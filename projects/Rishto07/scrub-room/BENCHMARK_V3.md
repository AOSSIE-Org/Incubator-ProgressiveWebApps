# Benchmark V3 — Text + OCR Noise + Bounding Boxes

- **Command:** `npm run benchmark:v3` (`src/core/benchmark_v3.test.ts`)
- **Date:** `2026-12-23`
- **Corpus:** 23 structured, negative, OCR-noisy, and contextual-only synthetic cases (`dev` 13 / `held-out` 10) + synthetic OCR bounding-box mapping check.

## Measured Results (Deterministic Rules Baseline)

| Subset | Cases (`n`) | TP | FP | FN | Precision | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| **`dev`** | 13 | 10 | 0 | 0 | `1.000` | `1.000` | `1.000` |
| **`held-out` (structured + negative)** | 7 | 5 | 0 | 0 | `1.000` | `1.000` | `1.000` |
| **`held-out` (all, incl. OCR-noisy + contextual)** | 10 | 5 | 0 | **4** | `1.000` | **`0.556`** | **`0.714`** |

## Key Honest Finding
All 4 missed findings on `held-out` are **intentionally included blind spots**:
- 1 OCR-corrupted token (`gph_` instead of `ghp_`)
- 3 contextual entities (`Arjun Verma`, `Meridian Bank`, `Project Aurora`)

This confirms that **deterministic rules excel on exact patterns** (`F1 = 1.000` on structured held-out) while **contextual AI + human review** are essential for OCR noise and natural-language PII. Live Browser NER / Browser LLM / Ollama benchmark columns remain **pending live model execution** (never fabricated).
