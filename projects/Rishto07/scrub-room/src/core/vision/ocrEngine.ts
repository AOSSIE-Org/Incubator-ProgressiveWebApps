import { detectInText } from '../detectors';
import { CATEGORY_META } from '../types';
import type { OcrResult, OcrWordBox, PixelRect, RedactionRegion } from './types';

export interface OcrProgressUpdate {
  status: string;
  progress: number;
}

/**
 * Pure helper: maps deterministic findings in OCR text back to word bounding boxes.
 * Exported separately so coordinate mapping can be thoroughly unit-tested without WASM.
 */
export function mapOcrFindingsToRegions(words: OcrWordBox[], fullText: string): RedactionRegion[] {
  if (words.length === 0 || !fullText.trim()) return [];
  const { findings } = detectInText('ocr', fullText);
  if (findings.length === 0) return [];

  // Reconstruct approximate character offsets for each OCR word in fullText.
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

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let confSum = 0;

    for (const o of overlapping) {
      const b = o.word.bbox;
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
      confSum += o.word.confidence;
    }

    const pad = 4;
    const rect: PixelRect = {
      x: Math.max(0, minX - pad),
      y: Math.max(0, minY - pad),
      width: Math.max(8, maxX - minX + pad * 2),
      height: Math.max(8, maxY - minY + pad * 2),
    };

    regions.push({
      id: `ocr-${i}-${rect.x}-${rect.y}`,
      rect,
      source: 'ocr',
      status: CATEGORY_META[f.category].defaultAccepted ? 'accepted' : 'pending',
      category: f.category,
      label: CATEGORY_META[f.category].label,
      confidence: Math.round(confSum / overlapping.length),
    });
  }

  return regions;
}

/**
 * Lazy-loaded Tesseract.js worker OCR runner.
 * Never loads Tesseract WASM until the user explicitly triggers OCR on a screenshot.
 */
export async function runScreenshotOcr(
  source: string | File | Blob,
  options: {
    language?: string;
    onProgress?: (update: OcrProgressUpdate) => void;
    signal?: AbortSignal;
  } = {},
): Promise<OcrResult> {
  const language = options.language ?? 'eng';
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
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
    const { data } = await worker.recognize(source, {}, { blocks: true, text: true });
    const words: OcrWordBox[] = [];

    for (const block of data.blocks ?? []) {
      for (const para of block.paragraphs ?? []) {
        for (const line of para.lines ?? []) {
          for (const w of line.words ?? []) {
            words.push({
              text: w.text,
              confidence: w.confidence,
              bbox: {
                x: w.bbox.x0,
                y: w.bbox.y0,
                width: Math.max(0, w.bbox.x1 - w.bbox.x0),
                height: Math.max(0, w.bbox.y1 - w.bbox.y0),
              },
            });
          }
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
    };
  } finally {
    options.signal?.removeEventListener('abort', onAbort);
    await worker.terminate().catch(() => {
      // ignore termination race
    });
  }
}
