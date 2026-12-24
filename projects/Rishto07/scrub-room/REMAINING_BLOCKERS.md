# Remaining Blockers Before Upstream AOSSIE PR

Zero critical code, security, or build defects remain in `projects/Rishto07/scrub-room/`. Only the following human-side actions remain:

1. **Sign `CAA.md` (Required — Legal):** Copy `CAA.md` from the incubator root into `projects/Rishto07/scrub-room/CAA.md` and sign with your exact GitHub username (`Rishto07`) and date.
2. **Export Authentic `prompts/` Transcript (Required):** Export user-facing prompts and responses from Phases 04–07, scrub them with ScrubRoom itself, and save as `prompts/0001-prompt.md`, `prompts/0002-response.md`, etc.
3. **One-Time Live Downloads (Optional Before PR, Recommended):**
   - Click *Browser NER* (~108 MB) / *Browser LLM* (~390 MB) once to verify on-device Intel Arc WebGPU/WASM inference and offline cache reload.
   - Click *Run Offline OCR* once online to cache `eng.traineddata`, then test offline OCR.
4. **Live Cloud BYOK Test (Optional):** Enter a temporary user-owned API key through the UI to verify live OpenAI/Gemini responses.
5. **Deploy & Record Demo Video (Required):** Deploy `dist/` to GitHub Pages (see `DEPLOYMENT_GUIDE.md`) and record a 2–3 minute video showing install + offline + AI + screenshot redaction (see `DEMO_RECORDING_GUIDE.md`).
6. **Public Discord Announcement (Required):** After opening the PR strictly inside `projects/Rishto07/scrub-room/`, announce it publicly on AOSSIE Discord (no private mentor DMs).
