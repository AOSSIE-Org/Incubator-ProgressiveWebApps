# OCR Validation — ScrubRoom (Phase 06)

- **Library:** `tesseract.js` `^7.0.0` (Apache-2.0) — lazy-loaded only when the user clicks **Run Offline OCR**.
- **Language:** English (`eng`) enabled by default; Hindi (`hin`) deferred pending model size & offline validation.
- **Worker & Cancellation:** Runs inside Tesseract's Web Worker; `AbortSignal` calls `worker.terminate()`.

## Verified Capabilities
- `mapOcrFindingsToRegions()` **VERIFIED** via Vitest (`vision.test.ts` + `benchmark_v3.test.ts`):
  - Maps detected email (`dev.alex@acme.invalid`) and GitHub token (`ghp_...`) word spans accurately to padded pixel bounding boxes.
  - Default-accepts high-risk secrets (`api_key`), leaves lower-risk items (`email`) `pending` for human review.
- **Honest Limitation — Live Tesseract Traineddata Fetch:** Automated CI/Playwright tests did **not** download remote Tesseract `eng.traineddata` from `cdn.jsdelivr.net` / `tessdata.projectnaptha.com` so our zero-external-network privacy test stays strict. Live OCR accuracy/latency should be verified manually once online to populate browser cache, then tested offline.
