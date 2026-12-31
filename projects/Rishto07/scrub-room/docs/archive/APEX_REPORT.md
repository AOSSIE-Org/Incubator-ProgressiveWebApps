# PROJECT ODYSSEY — PHASE 08: SCRUBROOM — APEX REPORT

- **Version:** `v0.3.0-apex`
- **Project Path:** `projects/Rishto07/scrub-room/`
- **Target:** `AOSSIE-Org/Incubator-ProgressiveWebApps` (GSoC 2027 Official Idea **I1**)
- **Date:** `2026-12-23`

---

## 1. Final Implementation Status
ScrubRoom is a complete, offline-capable, zero-backend Progressive Web App combining:
- **Deterministic privacy redaction:** 22 local rules across 10 categories in an off-main-thread Web Worker, session-consistent pseudonymisation (`[SECRET_001]`, `[EMAIL_001]`, etc.), and AOSSIE `prompts/NNNN-role.md` ZIP export with verification.
- **Three real optional AI pathways:**
  - **Browser NER:** `Xenova/bert-base-NER` (~108 MB quantized `q8`, clearly labeled non-LLM classifier).
  - **Browser LLM:** `onnx-community/Qwen2.5-0.5B-Instruct` (~390 MB quantized `q4f16`/`q4`, genuine generative LLM).
  - **Local Ollama / xOllama:** `http://127.0.0.1:11434` & `http://127.0.0.1:22434` presets with localhost-only restriction.
  - **Cloud BYOK:** OpenAI (`gpt-4o-mini`) & Google Gemini (`gemini-2.0-flash`) with header-only RAM keys, pre-redacted inspectable payload preview, and mandatory per-call consent.
- **Screenshot Privacy Workspace:** PNG/JPEG/WebP import (drag-drop, file picker, `Ctrl+V`), lazy-loaded offline OCR (`tesseract.js` v7), word bounding-box mapping, interactive drag-to-draw opaque masking, Mask/Keep/Delete controls, permanent offscreen `<canvas>` export stripping EXIF/XMP/original bytes.
- **AOSSIE Incubator polish:** Restored mobile Undo/Redo, minimal AOSSIE footer (`Privacy`, `Terms of Use`, `Share`, `Support AOSSIE`), **unsigned** `CAA.md` ready for personal signature, strict CSP, GPL-3.0, and `CREDITS.md`.

---

## 2. Real Live Local LLM Evidence (`xollama` + `phi4-mini:latest`)
- **Executable:** `C:\Users\<user>\AppData\Local\Programs\xOllama\xollama.exe` (`0.40.22-xollama.1`)
- **Endpoint:** `http://127.0.0.1:22434` (uses existing `C:\Users\<user>\.ollama\models`, `14 blobs / 5.6 GB`)
- **Hardware quirk resolved:** Default Vulkan probe (`opencoti-llamafile --gpu vulkan`) hit `signal 11` on Intel Arc B390 (`500`). Running with `OLLAMA_VULKAN=false`, `OLLAMA_IGPU_ENABLE=0`, and `options.num_gpu=0` succeeded cleanly on CPU.
- **Prompt improvement (Phase 07 → Phase 08):**
  - **Before:** Merged entire sentence into one quote and returned `"person|organization|location"` (`12,654 ms`, `82 tokens`).
  - **After (atomic prompt):** Returned **`"quote":"Priya Deshmukh"`**, **`"category":"person"`**, **`"confidence":"high"`** (`11,637 ms`, `36 tokens`, **0 hallucination**, exact verbatim span).
  - **Honest recall note:** On the 4-entity sentence, `phi4-mini:latest` emitted 1/4 entities (`P=1.00`, `R=0.25`, `F1=0.40`), confirming that human review remains essential.

---

## 3. Final Quality Gates (All Passing)
- `npm run typecheck`: **EXIT 0**
- `npm run lint`: **EXIT 0**
- `npm test`: **33/33 PASSED** (`7 files`, `2.60s`)
  - Benchmark V2: `dev` `F1=0.909`, `heldOutStructured` `F1=0.952`, `heldOutAll` `F1=0.800`
  - Benchmark V3: `dev` `F1=1.000`, `heldStructured` `F1=1.000`, `heldAll` `F1=0.714` (`4 FN` contextual/OCR-noisy blind spots honestly reported)
- `npm run build`: **EXIT 0** (`index.js` `366.76 kB` / `111.13 kB` gzip; lazy ML & OCR chunks excluded from initial `dist/sw.js` precache)
- `npm run test:e2e`: **8/8 PASSED** (desktop + mobile Chromium, 0 axe-core WCAG 2A/2AA violations, 0 external requests, XSS safe, true offline SW reload verified, synthetic screenshot + manual opaque mask verified)
- **Git working tree:** `?? projects/Rishto07/` (zero upstream files modified; nothing pushed, deployed, or submitted).

---

## 4. Remaining Human Actions Before Opening PR
1. **Sign `CAA.md`** manually with `Rishto07` and date (already copied unsigned into `projects/Rishto07/scrub-room/CAA.md`).
2. **Export & scrub authentic `prompts/` transcripts** (Phases 04–08 user-facing prompts and responses) using ScrubRoom itself and save as `prompts/0001-prompt.md`, `prompts/0002-response.md`, etc.
3. **Optional live asset checks:** One-time consented downloads for `Xenova/bert-base-NER` (~108 MB), `Qwen2.5-0.5B-Instruct` (~390 MB), Tesseract `eng.traineddata`, and any authorized Cloud BYOK key.
4. **Deploy `dist/` to GitHub Pages** (see [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)) and **record the 2–3 min demo video** (see [DEMO_RECORDING_GUIDE.md](DEMO_RECORDING_GUIDE.md)).

---

## 5. Ready-to-Use Pull Request Description Draft

```markdown
## ScrubRoom — Local-First Privacy Workspace for AI Transcripts & Screenshots

**Folder:** `projects/Rishto07/scrub-room/`
**Track:** AOSSIE GSoC 2027 — Idea I1 (LLM-powered web app)
**Live Demo:** `[PENDING — add GitHub Pages URL after deployment]`
**Demo Video:** `[PENDING — add install + offline + AI + screenshot video URL]`

### Problem
Contributors sharing AI coding conversations (including AOSSIE `prompts/` submissions) and debugging screenshots routinely risk leaking API keys, credentials, local paths, emails, and internal project details.

### Solution
ScrubRoom is a zero-backend, offline-capable static PWA (`IMPORT → DETECT → REVIEW → REDACT → VALIDATE → EXPORT`):
- 22 deterministic rules in a Web Worker + session-consistent in-memory pseudonymisation (`[SECRET_001]`, `[EMAIL_001]`)
- AOSSIE-compatible `prompts/NNNN-(prompt|response|system|message).md` ZIP export with verification
- Optional contextual AI: Browser NER (`Xenova/bert-base-NER`, non-LLM), Browser LLM (`Qwen2.5-0.5B-Instruct`), Local Ollama / xOllama (`:11434` / `:22434`), and consent-gated Cloud BYOK (OpenAI / Gemini)
- Screenshot Privacy Workspace with lazy-loaded offline OCR (`tesseract.js`), drag-to-draw opaque masking, and permanent raster export stripping metadata

### Verification
- `npm run typecheck` / `npm run lint` / `npm run build`: PASS
- `npm test`: 33/33 PASS (incl. Benchmark V2 & V3, pixel overwrite verification)
- `npm run test:e2e`: 8/8 PASS (desktop & mobile Chromium, 0 axe WCAG 2A/2AA violations, 0 external network requests, offline SW reload)
- Live local LLM: Verified on `xollama 0.40.22-xollama.1` (`phi4-mini:latest`, CPU fallback on Intel Core Ultra X7 358H)

### AI Usage Disclosure
Developed interactively with Antigravity (AI coding assistant). All outputs were reviewed, tested, and verified locally. Authentic redacted prompts/responses will be placed in `prompts/` before requesting final review.

### Checklist
- [x] Changes strictly inside `projects/Rishto07/scrub-room/`
- [x] GPL-3.0 + `CREDITS.md` + `AGENTS.md` + desktop/mobile screenshots included
- [ ] `CAA.md` signed by `Rishto07`
- [ ] Authentic redacted `prompts/` transcripts added
- [ ] Live deployment link & demo video added
```

---

## 6. Public Discord Announcement Draft

> Hi everyone! I'm building **ScrubRoom**, a local-first PWA for AOSSIE's GSoC 2027 Idea I1 (`Incubator-ProgressiveWebApps`) that helps contributors redact secrets, PII, and sensitive screenshot regions before sharing AI transcripts (`prompts/` ZIP export). It runs offline with 22 deterministic rules plus optional Browser NER, Browser LLM, local Ollama/xOllama, and consent-gated BYOK cloud review. I'll share the draft PR link once my signed `CAA.md`, scrubbed `prompts/` history, GitHub Pages deploy, and demo video are ready — would love any early feedback on scope!

---

## 7. Final Verdict
**`BLOCKED BY SPECIFIC OUTSTANDING REQUIREMENTS`** (strictly human-side submission gates: signed `CAA.md`, exported & scrubbed `prompts/` history, GitHub Pages deployment, and recorded demo video; **zero code/test blockers remain**).
