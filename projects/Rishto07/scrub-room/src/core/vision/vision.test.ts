import { describe, expect, it } from 'vitest';
import { BrowserLlmProvider } from '../providers/browserLlmProvider';
import { BrowserNerProvider } from '../providers/browserProvider';
import {
  MAX_IMAGE_BYTES,
  applyOpaqueMaskToRgba,
  clampRect,
  validateImageFile,
  verifyMaskedPixels,
} from './imageSanitizer';
import { mapOcrFindingsToRegions } from './ocrEngine';
import type { OcrWordBox } from './types';

describe('image validation & adversarial safety', () => {
  it('accepts PNG, JPEG, and WebP and rejects SVG/HTML/empty/oversized', () => {
    expect(validateImageFile({ name: 'a.png', type: 'image/png', size: 1000 })).toBe('image/png');
    expect(validateImageFile({ name: 'b.jpg', type: 'image/jpeg', size: 1000 })).toBe('image/jpeg');
    expect(validateImageFile({ name: 'c.webp', type: 'image/webp', size: 1000 })).toBe('image/webp');
    expect(() => validateImageFile({ name: 'xss.svg', type: 'image/svg+xml', size: 100 })).toThrow(/unsupported/i);
    expect(() => validateImageFile({ name: 'empty.png', type: 'image/png', size: 0 })).toThrow(/empty/i);
    expect(() => validateImageFile({ name: 'huge.png', type: 'image/png', size: MAX_IMAGE_BYTES + 1 })).toThrow(/15 MB/i);
  });

  it('clamps out-of-bounds and negative rectangles safely', () => {
    expect(clampRect({ x: -10, y: -5, width: 200, height: 100 }, 80, 60)).toEqual({
      x: 0,
      y: 0,
      width: 80,
      height: 60,
    });
  });
});

describe('permanent opaque pixel masking verification', () => {
  it('overwrites every masked pixel permanently and preserves unmasked pixels', () => {
    const w = 10;
    const h = 10;
    const original = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i += 1) {
      original[i * 4] = 200;
      original[i * 4 + 1] = 100;
      original[i * 4 + 2] = 50;
      original[i * 4 + 3] = 255;
    }

    const maskRect = { x: 2, y: 3, width: 4, height: 3 };
    const masked = applyOpaqueMaskToRgba(original, w, h, [maskRect]);

    const check = verifyMaskedPixels(masked, w, h, [maskRect]);
    expect(check.ok).toBe(true);
    expect(check.checkedPixels).toBe(12);
    expect(check.mismatchedPixels).toBe(0);

    // Pixel outside mask remains untouched.
    expect(masked[0]).toBe(200);
    expect(masked[1]).toBe(100);
    expect(masked[2]).toBe(50);

    // Original buffer was NOT mutated.
    const innerIdx = (3 * w + 2) * 4;
    expect(original[innerIdx]).toBe(200);
    expect(masked[innerIdx]).toBe(17);
  });
});

describe('OCR finding-to-bounding-box mapping', () => {
  it('maps detected email and token spans to padded bounding boxes', () => {
    const words: OcrWordBox[] = [
      { text: 'Email:', confidence: 95, bbox: { x: 10, y: 10, width: 50, height: 18 } },
      { text: 'dev.alex@acme.invalid', confidence: 91, bbox: { x: 68, y: 10, width: 160, height: 18 } },
      { text: 'Key:', confidence: 94, bbox: { x: 10, y: 40, width: 36, height: 18 } },
      { text: 'ghp_000000000000000000000000000000000000', confidence: 88, bbox: { x: 54, y: 40, width: 290, height: 18 } },
    ];
    const fullText = words.map((w) => w.text).join(' ');
    const regions = mapOcrFindingsToRegions(words, fullText);
    expect(regions).toHaveLength(2);
    expect(regions[0]!.category).toBe('email');
    expect(regions[0]!.rect.x).toBe(64);
    expect(regions[1]!.category).toBe('api_key');
    expect(regions[1]!.status).toBe('accepted');
  });
});

describe('Browser NER vs Browser LLM distinction', () => {
  it('keeps classifier and generative LLM explicitly separated', async () => {
    const ner = new BrowserNerProvider();
    const llm = new BrowserLlmProvider();
    expect(ner.isGenerativeLLM).toBe(false);
    expect(llm.isGenerativeLLM).toBe(true);
    const llmAvail = await llm.checkAvailability();
    expect(llmAvail.models?.[0]).toBe('onnx-community/Qwen2.5-0.5B-Instruct');
  });
});

describe('binary PNG metadata chunk inspection (helper only — jsdom)', () => {
  it('checks pure byte-scanner helper only; real Canvas export stripping is verified in Playwright E2E', () => {
    const textChunkMarker = new TextEncoder().encode('tEXt');
    const authorSecret = new TextEncoder().encode('Author\0SECRET_USER');
    const dirtyBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...textChunkMarker, ...authorSecret]);
    const cleanBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    const containsBytes = (haystack: Uint8Array, needle: Uint8Array) => {
      outer: for (let i = 0; i <= haystack.length - needle.length; i += 1) {
        for (let j = 0; j < needle.length; j += 1) {
          if (haystack[i + j] !== needle[j]) continue outer;
        }
        return true;
      }
      return false;
    };

    expect(containsBytes(dirtyBytes, textChunkMarker)).toBe(true);
    expect(containsBytes(cleanBytes, textChunkMarker)).toBe(false);
    expect(containsBytes(cleanBytes, authorSecret)).toBe(false);
  });
});
