import type { MaskMode, PixelRect, RedactionRegion, SupportedImageMime } from './types';

export const ALLOWED_IMAGE_MIMES = new Set<SupportedImageMime>([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB safety cap
export const MAX_IMAGE_DIMENSION = 8192;

export function validateImageFile(file: { type: string; size: number; name: string }): SupportedImageMime {
  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 15 MB local image safety limit.`);
  }
  const mime = file.type.toLowerCase() as SupportedImageMime;
  if (!ALLOWED_IMAGE_MIMES.has(mime)) {
    throw new Error(`Unsupported image format "${file.type || 'unknown'}". Use PNG, JPEG, or WebP.`);
  }
  return mime;
}

export function clampRect(rect: PixelRect, imgWidth: number, imgHeight: number): PixelRect {
  const x = Math.max(0, Math.min(imgWidth, Math.round(rect.x)));
  const y = Math.max(0, Math.min(imgHeight, Math.round(rect.y)));
  const maxW = Math.max(0, imgWidth - x);
  const maxH = Math.max(0, imgHeight - y);
  const width = Math.max(0, Math.min(maxW, Math.round(rect.width)));
  const height = Math.max(0, Math.min(maxH, Math.round(rect.height)));
  return { x, y, width, height };
}

/**
 * Pure RGBA pixel-buffer opaque masking helper.
 * Permanently overwrites covered pixels so no original RGB values remain.
 * Used both in unit tests and verification checks.
 */
export function applyOpaqueMaskToRgba(
  data: Uint8ClampedArray,
  imgWidth: number,
  imgHeight: number,
  regions: PixelRect[],
  fillRgba: [number, number, number, number] = [17, 17, 17, 255],
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data);
  const [r, g, b, a] = fillRgba;

  for (const rawRect of regions) {
    const rect = clampRect(rawRect, imgWidth, imgHeight);
    for (let y = rect.y; y < rect.y + rect.height; y += 1) {
      for (let x = rect.x; x < rect.x + rect.width; x += 1) {
        const idx = (y * imgWidth + x) * 4;
        out[idx] = r;
        out[idx + 1] = g;
        out[idx + 2] = b;
        out[idx + 3] = a;
      }
    }
  }
  return out;
}

/**
 * Verifies that every pixel inside every accepted opaque mask matches expected fill RGBA.
 */
export function verifyMaskedPixels(
  data: Uint8ClampedArray,
  imgWidth: number,
  imgHeight: number,
  regions: PixelRect[],
  expectedRgba: [number, number, number, number] = [17, 17, 17, 255],
  tolerance = 0,
): { ok: boolean; checkedPixels: number; mismatchedPixels: number } {
  let checkedPixels = 0;
  let mismatchedPixels = 0;
  const [er, eg, eb, ea] = expectedRgba;

  for (const rawRect of regions) {
    const rect = clampRect(rawRect, imgWidth, imgHeight);
    for (let y = rect.y; y < rect.y + rect.height; y += 1) {
      for (let x = rect.x; x < rect.x + rect.width; x += 1) {
        const idx = (y * imgWidth + x) * 4;
        checkedPixels += 1;
        const dr = Math.abs((data[idx] ?? 0) - er);
        const dg = Math.abs((data[idx + 1] ?? 0) - eg);
        const db = Math.abs((data[idx + 2] ?? 0) - eb);
        const da = Math.abs((data[idx + 3] ?? 0) - ea);
        if (dr > tolerance || dg > tolerance || db > tolerance || da > tolerance) {
          mismatchedPixels += 1;
        }
      }
    }
  }

  return {
    ok: mismatchedPixels === 0,
    checkedPixels,
    mismatchedPixels,
  };
}

/**
 * Renders a brand-new sanitised raster image onto a clean offscreen Canvas,
 * stripping EXIF/XMP/original metadata and permanently replacing masked pixels.
 */
export async function renderSanitizedImageBlob(
  sourceUrl: string,
  regions: RedactionRegion[],
  options: {
    maskMode?: MaskMode;
    outputMime?: SupportedImageMime;
    quality?: number;
  } = {},
): Promise<{ blob: Blob; width: number; height: number; bytes: Uint8Array }> {
  const maskMode = options.maskMode ?? 'opaque';
  const outputMime = options.outputMime ?? 'image/png';
  const quality = options.quality ?? 0.92;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode image for sanitised export.'));
    el.src = sourceUrl;
  });

  if (img.naturalWidth === 0 || img.naturalHeight === 0) {
    throw new Error('Image has invalid dimensions.');
  }
  if (img.naturalWidth > MAX_IMAGE_DIMENSION || img.naturalHeight > MAX_IMAGE_DIMENSION) {
    throw new Error(`Image exceeds ${MAX_IMAGE_DIMENSION}px safety dimension limit.`);
  }

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  // Paint white base for opaque JPEG export if transparent pixels exist.
  if (outputMime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);

  const accepted = regions.filter((r) => r.status === 'accepted');
  for (const r of accepted) {
    const rect = clampRect(r.rect, canvas.width, canvas.height);
    if (rect.width === 0 || rect.height === 0) continue;

    if (maskMode === 'opaque') {
      ctx.fillStyle = '#111111';
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    } else {
      // Aesthetic pixelation (warned in UI as weaker than opaque masking!)
      const block = Math.max(8, Math.round(Math.min(rect.width, rect.height) / 5));
      const sample = ctx.getImageData(rect.x, rect.y, rect.width, rect.height);
      const px = sample.data;
      for (let by = 0; by < rect.height; by += block) {
        for (let bx = 0; bx < rect.width; bx += block) {
          const sx = Math.min(rect.width - 1, bx + Math.floor(block / 2));
          const sy = Math.min(rect.height - 1, by + Math.floor(block / 2));
          const si = (sy * rect.width + sx) * 4;
          const rVal = px[si] ?? 0;
          const gVal = px[si + 1] ?? 0;
          const bVal = px[si + 2] ?? 0;
          const aVal = px[si + 3] ?? 255;
          ctx.fillStyle = `rgba(${rVal},${gVal},${bVal},${aVal / 255})`;
          ctx.fillRect(rect.x + bx, rect.y + by, Math.min(block, rect.width - bx), Math.min(block, rect.height - by));
        }
      }
    }
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode sanitised image.'))),
      outputMime,
      quality,
    );
  });

  const arrayBuffer = await blob.arrayBuffer();
  return {
    blob,
    width: canvas.width,
    height: canvas.height,
    bytes: new Uint8Array(arrayBuffer),
  };
}
