# Third-Party Credits & Licensing — ScrubRoom

ScrubRoom is licensed under **GPL-3.0-only** to match `AOSSIE-Org/Incubator-ProgressiveWebApps`.

## Direct Runtime Dependencies (Not Committed — Installed via npm)
| Package | License | Purpose |
|---|---|---|
| `react` / `react-dom` | MIT | UI library |
| `fflate` | MIT | Local ZIP creation & integrity verification |
| `lucide-react` | ISC | Accessible SVG UI icons |
| `@huggingface/transformers` | Apache-2.0 | Optional in-browser ONNX Runtime Web inference (NER & LLM) |
| `tesseract.js` | Apache-2.0 | Optional lazy-loaded offline browser OCR |

## Optional Runtime Model Weights (Fetched Only With User Consent — Never Committed)
| Model | Source | License | Purpose |
|---|---|---|---|
| `Xenova/bert-base-NER` | https://huggingface.co/Xenova/bert-base-NER | MIT | Optional quantized `q8` on-device NER classifier (~108 MB) |
| `onnx-community/Qwen2.5-0.5B-Instruct` | https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct | Apache-2.0 | Optional quantized `q4f16`/`q4` in-browser instruction-tuned LLM (~390 MB) |
| Tesseract `eng.traineddata` | https://tessdata.projectnaptha.com | Apache-2.0 | Optional English OCR language data |

## Fonts & Datasets
- **Fonts:** System UI and system monospace stacks only — **zero third-party fonts bundled or loaded over the network**.
- **Test Data:** 100% original synthetic fixtures authored for ScrubRoom tests and benchmarks.
