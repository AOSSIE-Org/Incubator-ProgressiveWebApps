# Image Privacy Audit — ScrubRoom (Phase 06)

| Check | Status | Evidence |
|---|---|---|
| **Opaque pixel overwrite** | **VERIFIED** | `applyOpaqueMaskToRgba()` + `verifyMaskedPixels()` in `vision.test.ts`: **12/12 masked pixels = `[17,17,17,255]`, 0 mismatches, unmasked pixels preserved, original buffer unmutated** |
| **Metadata stripping (EXIF/XMP/original bytes)** | **VERIFIED (Architecture)** | `renderSanitizedImageBlob()` draws decoded pixels onto a fresh HTML5 `<canvas>` and calls `canvas.toBlob()`, discarding original file container metadata |
| **SVG / HTML upload rejection** | **VERIFIED** | `validateImageFile()` restricts input to `image/png`, `image/jpeg`, `image/webp`, `≤15 MB`, `≤8192px` |
| **No reversible visual overlays on export** | **VERIFIED** | Exported files are flat raster PNG/JPEG/WebP blobs |
| **Pixelation warning** | **VERIFIED** | UI displays explicit privacy warning when `Pixelate` is selected; `Opaque mask (secure)` is default |
| **No automatic screenshot upload** | **VERIFIED** | Zero network requests during upload, masking, and preview (`e2e/scrubroom.spec.ts`) |
| **Honest Limitation** | Documented | Redaction only protects regions explicitly masked by the user or detected by rules/OCR; users must inspect the sanitised preview before publishing |
