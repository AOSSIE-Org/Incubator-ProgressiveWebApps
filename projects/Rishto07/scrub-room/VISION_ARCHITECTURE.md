# Vision Architecture — ScrubRoom (Phase 06)

## Pipeline
```text
Image Import (PNG / JPEG / WebP, ≤15 MB, ≤8192px)
   │  (drag-drop, file picker, Ctrl+V clipboard)
   ▼
validateImageFile() ── rejects SVG/HTML/empty/oversized
   │
   ▼
Optional Offline OCR (tesseract.js v7, lazy-loaded worker, English)
   │
   ▼
mapOcrFindingsToRegions() ── runs 22 deterministic rules → padded word bounding boxes
   │
   ▼
ScreenshotWorkspace (interactive drag-to-draw + Mask/Keep/Delete + Sanitised Preview)
   │
   ▼
renderSanitizedImageBlob() ── fresh offscreen <canvas> (strips EXIF/XMP/original bytes)
   │  Default: solid opaque #111111 fill | Optional: aesthetic pixelation (warned weaker)
   ▼
Permanent raster export (PNG / JPEG / WebP)
```

## Key Design Decisions
- **Lazy loading:** `tesseract.js` (`15.83 kB` wrapper chunk) and `@huggingface/transformers` are dynamically imported and excluded from `dist/sw.js` initial app-shell precaching.
- **Coordinate accuracy:** Pointer events map client coords to native pixel coords using `imgWidth / bounds.width` and `imgHeight / bounds.height`.
- **Irreversible masking:** Export renders pixels onto a brand-new Canvas rather than saving SVG/CSS overlays.
- **Pure testable helpers:** `applyOpaqueMaskToRgba()`, `verifyMaskedPixels()`, `clampRect()`, and `mapOcrFindingsToRegions()` execute deterministically in Node/Vitest without WASM.
