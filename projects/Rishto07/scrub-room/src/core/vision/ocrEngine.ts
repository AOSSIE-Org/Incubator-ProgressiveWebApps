import { detectInText } from '../detectors';
import { CATEGORY_META, type Finding } from '../types';
import type { OcrResult, OcrWordBox, PixelRect, RedactionRegion } from './types';

export interface OcrProgressUpdate {
  status: string;
  progress: number;
}

export interface MapOcrOptions {
  /** Scale factor used on the OCR canvas relative to original image (e.g. 2 for 2× upscale). */
  scaleX?: number;
  scaleY?: number;
  /** Padding in original-image pixels added around each mapped box. */
  padding?: number;
  /** Whether to merge overlapping or nearly touching regions on the same line. */
  merge?: boolean;
  /** Include RFC example domains (@example.com/.org/.net) — defaults to true for form OCR scans. */
  includeExampleDomains?: boolean;
}

function maskSnippet(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 4) return '••••';
  return `${trimmed.slice(0, 2)}••••${trimmed.slice(-2)}`;
}

/**
 * Pure helper: computes an upscale factor for small screenshots so Tesseract reads crisp glyphs.
 * Upscaling stays capped to avoid excessive memory usage in-browser.
 */
export function computeUpscaleFactor(width: number, height: number): number {
  const maxDim = Math.max(width, height);
  if (maxDim <= 0) return 1;
  if (maxDim < 800) return 2;
  if (maxDim < 1400) return 1.5;
  return 1;
}

/**
 * Pure helper: detects dark-mode screenshots by sampling mean perceptual luminance.
 * Returns true when mean luminance < 110 (0–255 scale), indicating inversion helps OCR.
 */
export function shouldInvertForDarkMode(rgba: Uint8ClampedArray): boolean {
  if (rgba.length < 4) return false;
  let sum = 0;
  let count = 0;
  // Sample every 4th pixel for speed on large screenshots.
  for (let i = 0; i < rgba.length; i += 16) {
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    sum += 0.299 * r + 0.587 * g + 0.114 * b;
    count += 1;
  }
  return count > 0 && sum / count < 110;
}

/**
 * Pure helper: merges overlapping or nearly touching OCR redaction boxes on the same line.
 */
export function mergeSameLineRegions(regions: RedactionRegion[], gapPx = 6): RedactionRegion[] {
  if (regions.length <= 1) return regions;
  const sorted = [...regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
  const merged: RedactionRegion[] = [];

  for (const current of sorted) {
    const prev = merged[merged.length - 1];
    if (!prev) {
      merged.push({ ...current, rect: { ...current.rect } });
      continue;
    }

    const prevBottom = prev.rect.y + prev.rect.height;
    const currBottom = current.rect.y + current.rect.height;
    const overlapY = Math.min(prevBottom, currBottom) - Math.max(prev.rect.y, current.rect.y);
    const minH = Math.min(prev.rect.height, current.rect.height);
    const sameLine = overlapY >= minH * 0.45;
    const touchingX = current.rect.x <= prev.rect.x + prev.rect.width + gapPx;

    if (sameLine && touchingX && prev.category === current.category) {
      const minX = Math.min(prev.rect.x, current.rect.x);
      const minY = Math.min(prev.rect.y, current.rect.y);
      const maxX = Math.max(prev.rect.x + prev.rect.width, current.rect.x + current.rect.width);
      const maxY = Math.max(prevBottom, currBottom);
      prev.rect = { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
      if (prev.confidence !== undefined && current.confidence !== undefined) {
        prev.confidence = Math.round((prev.confidence + current.confidence) / 2);
      }
      if (current.status === 'accepted') prev.status = 'accepted';
    } else {
      merged.push({ ...current, rect: { ...current.rect } });
    }
  }

  return merged;
}

/**
 * Pure helper: maps arbitrary text findings (deterministic OCR OR contextual AI suggestions)
 * back to padded, scaled pixel bounding boxes on the screenshot.
 */
export function mapSpansToOcrRegions(
  words: OcrWordBox[],
  fullText: string,
  findings: Finding[],
  options: MapOcrOptions & { source?: 'ocr' | 'ai'; forcePending?: boolean } = {},
): RedactionRegion[] {
  if (words.length === 0 || !fullText.trim() || findings.length === 0) return [];

  const scaleX = options.scaleX && options.scaleX > 0 ? options.scaleX : 1;
  const scaleY = options.scaleY && options.scaleY > 0 ? options.scaleY : 1;
  const pad = options.padding ?? 4;
  const shouldMerge = options.merge ?? true;
  const source = options.source ?? 'ocr';
  const forcePending = options.forcePending ?? source === 'ai';

  // Reconstruct character offsets for each OCR word in fullText.
  const wordOffsets: Array<{ word: OcrWordBox; start: number; end: number }> = [];
  let cursor = 0;
  for (const w of words) {
    const clean = w.text.trim();
    if (!clean) continue;
    const idx = fullText.indexOf(clean, cursor);
    if (idx !== -1) {
      wordOffsets.push({ word: w, start: idx, end: idx + clean.length });
      cursor = idx + clean.length;
    }
  }

  const regions: RedactionRegion[] = [];
  for (let i = 0; i < findings.length; i += 1) {
    const f = findings[i]!;
    const overlapping = wordOffsets.filter((wo) => wo.start < f.end && wo.end > f.start);
    if (overlapping.length === 0) continue;

    // Group overlapping words by line so multi-line spans emit neat per-line boxes instead of giant blocks.
    const groups = new Map<number, typeof overlapping>();
    overlapping.forEach((o) => {
      const key = o.word.lineIndex ?? 0;
      const bucket = groups.get(key) ?? [];
      bucket.push(o);
      groups.set(key, bucket);
    });

    for (const [lineKey, group] of groups.entries()) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let confSum = 0;

      for (const o of group) {
        const b = o.word.bbox;
        minX = Math.min(minX, b.x / scaleX);
        minY = Math.min(minY, b.y / scaleY);
        maxX = Math.max(maxX, (b.x + b.width) / scaleX);
        maxY = Math.max(maxY, (b.y + b.height) / scaleY);
        confSum += o.word.confidence;
      }

      const x = Math.max(0, Math.floor(minX - pad));
      const y = Math.max(0, Math.floor(minY - pad));
      const rect: PixelRect = {
        x,
        y,
        width: Math.max(8, Math.ceil(maxX - minX + pad * 2)),
        height: Math.max(8, Math.ceil(maxY - minY + pad * 2)),
      };

      regions.push({
        id: `${source}-${i}-${lineKey}-${rect.x}-${rect.y}`,
        rect,
        source,
        status: forcePending ? 'pending' : CATEGORY_META[f.category].defaultAccepted ? 'accepted' : 'pending',
        category: f.category,
        label: CATEGORY_META[f.category].label,
        confidence: Math.round(confSum / group.length),
        preview: maskSnippet(fullText.slice(f.start, f.end)),
      });
    }
  }

  return shouldMerge ? mergeSameLineRegions(regions) : regions;
}

function rectsOverlapSubstantially(a: PixelRect, b: PixelRect): boolean {
  const ix = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  const inter = ix * iy;
  if (inter <= 0) return false;
  const minArea = Math.max(1, Math.min(a.width * a.height, b.width * b.height));
  return inter / minArea >= 0.5;
}

/**
 * Pure helper: appends new AI-suggested regions while skipping duplicates that already
 * substantially overlap an existing rule, manual, or AI region on the same line.
 */
export function mergeNewAiRegions(
  existing: RedactionRegion[],
  incoming: RedactionRegion[],
): { merged: RedactionRegion[]; added: number; skippedDuplicates: number } {
  const out = [...existing];
  let added = 0;
  let skippedDuplicates = 0;

  for (const cand of incoming) {
    const dup = out.some((cur) => rectsOverlapSubstantially(cur.rect, cand.rect));
    if (dup) {
      skippedDuplicates += 1;
      continue;
    }
    out.push({ ...cand, source: 'ai', status: 'pending' });
    added += 1;
  }

  return { merged: out, added, skippedDuplicates };
}

/**
 * Pure helper: maps deterministic findings in OCR text back to padded, scaled word bounding boxes.
 * Exported separately so coordinate mapping can be thoroughly unit-tested without WASM.
 */
export function mapOcrFindingsToRegions(
  words: OcrWordBox[],
  fullText: string,
  options: MapOcrOptions = {},
): RedactionRegion[] {
  if (words.length === 0 || !fullText.trim()) return [];
  const { findings } = detectInText('ocr', fullText, {
    includeExampleDomains: options.includeExampleDomains ?? true,
  });
  return mapSpansToOcrRegions(words, fullText, findings, {
    ...options,
    source: 'ocr',
    forcePending: false,
  });
}

/**
 * Offscreen canvas pre-processing for better OCR accuracy on small and dark-mode screenshots.
 * Never uploads anything; runs purely in browser memory.
 */
async function preprocessImageForOcr(
  source: string | File | Blob,
): Promise<{ canvas: HTMLCanvasElement; scaleX: number; scaleY: number; inverted: boolean }> {
  const objectUrl = typeof source === 'string' ? source : URL.createObjectURL(source);
  const shouldRevoke = typeof source !== 'string';

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode screenshot for OCR preprocessing.'));
      el.src = objectUrl;
    });

    const scale = computeUpscaleFactor(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable for OCR preprocessing.');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const inverted = shouldInvertForDarkMode(imgData.data);
    if (inverted) {
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = 255 - (d[i] ?? 0);
        d[i + 1] = 255 - (d[i + 1] ?? 0);
        d[i + 2] = 255 - (d[i + 2] ?? 0);
      }
      ctx.putImageData(imgData, 0, 0);
    }

    return {
      canvas,
      scaleX: canvas.width / img.naturalWidth,
      scaleY: canvas.height / img.naturalHeight,
      inverted,
    };
  } finally {
    if (shouldRevoke) URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Lazy-loaded Tesseract.js worker OCR runner.
 * Never loads Tesseract WASM until the user explicitly triggers OCR on a screenshot.
 */
export async function runScreenshotOcr(
  source: string | File | Blob,
  options: {
    language?: string;
    /** Tesseract page segmentation mode ('3' = auto layout, '6' = single block, '11' = sparse text). */
    pageSegMode?: string;
    onProgress?: (update: OcrProgressUpdate) => void;
    signal?: AbortSignal;
  } = {},
): Promise<OcrResult> {
  const language = options.language ?? 'eng';
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  options.onProgress?.({ status: 'Preparing image locally…', progress: 5 });
  const prep = await preprocessImageForOcr(source);

  const { createWorker } = await import('tesseract.js');

  const worker = await createWorker(language, 1, {
    logger: (m: { status?: string; progress?: number }) => {
      if (typeof m.progress === 'number') {
        options.onProgress?.({
          status: m.status ?? 'Processing OCR…',
          progress: Math.round(m.progress * 100),
        });
      }
    },
  });

  const onAbort = () => {
    void worker.terminate();
  };
  options.signal?.addEventListener('abort', onAbort, { once: true });

  try {
    if (options.signal?.aborted) {
      throw new Error('OCR cancelled by user.');
    }
    await worker.setParameters({
      tessedit_pageseg_mode: (options.pageSegMode ?? '3') as unknown as import('tesseract.js').PSM,
    });
    const { data } = await worker.recognize(prep.canvas, {}, { blocks: true, text: true });
    const words: OcrWordBox[] = [];
    let lineIndex = 0;

    for (const block of data.blocks ?? []) {
      for (const para of block.paragraphs ?? []) {
        for (const line of para.lines ?? []) {
          for (const w of line.words ?? []) {
            words.push({
              text: w.text,
              confidence: w.confidence,
              lineIndex,
              bbox: {
                x: w.bbox.x0,
                y: w.bbox.y0,
                width: Math.max(0, w.bbox.x1 - w.bbox.x0),
                height: Math.max(0, w.bbox.y1 - w.bbox.y0),
              },
            });
          }
          lineIndex += 1;
        }
      }
    }

    const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      text: data.text ?? '',
      confidence: Math.round(data.confidence ?? 0),
      words,
      durationMs: Math.round(endMs - startMs),
      language,
      scaleX: prep.scaleX,
      scaleY: prep.scaleY,
      inverted: prep.inverted,
    };
  } finally {
    options.signal?.removeEventListener('abort', onAbort);
    await worker.terminate().catch(() => {
      // ignore termination race
    });
  }
}
