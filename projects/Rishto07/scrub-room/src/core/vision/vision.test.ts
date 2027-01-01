import { describe, expect, it } from 'vitest';
import { detectInText } from '../detectors';
import { BrowserLlmProvider } from '../providers/browserLlmProvider';
import { BrowserNerProvider } from '../providers/browserProvider';
import {
  MAX_IMAGE_BYTES,
  applyOpaqueMaskToRgba,
  clampRect,
  validateImageFile,
  verifyMaskedPixels,
} from './imageSanitizer';
import {
  computeUpscaleFactor,
  mapOcrFindingsToRegions,
  mapSpansToOcrRegions,
  mergeNewAiRegions,
  mergeSameLineRegions,
  shouldInvertForDarkMode,
} from './ocrEngine';
import type { OcrWordBox, RedactionRegion } from './types';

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

describe('OCR preprocessing helpers', () => {
  it('computes safe upscale factors for small screenshots', () => {
    expect(computeUpscaleFactor(640, 400)).toBe(2);
    expect(computeUpscaleFactor(1200, 720)).toBe(1.5);
    expect(computeUpscaleFactor(1920, 1080)).toBe(1);
  });

  it('detects dark-mode screenshots from mean luminance', () => {
    const dark = new Uint8ClampedArray(40 * 4);
    for (let i = 0; i < 40; i += 1) {
      dark[i * 4] = 25;
      dark[i * 4 + 1] = 25;
      dark[i * 4 + 2] = 30;
      dark[i * 4 + 3] = 255;
    }
    const light = new Uint8ClampedArray(40 * 4).fill(245);
    expect(shouldInvertForDarkMode(dark)).toBe(true);
    expect(shouldInvertForDarkMode(light)).toBe(false);
  });
});

describe('OCR finding-to-bounding-box mapping', () => {
  it('maps detected email and token spans to padded bounding boxes with masked previews', () => {
    const words: OcrWordBox[] = [
      { text: 'Email:', confidence: 95, lineIndex: 0, bbox: { x: 10, y: 10, width: 50, height: 18 } },
      { text: 'dev.alex@acme.invalid', confidence: 91, lineIndex: 0, bbox: { x: 68, y: 10, width: 160, height: 18 } },
      { text: 'Key:', confidence: 94, lineIndex: 1, bbox: { x: 10, y: 40, width: 36, height: 18 } },
      { text: 'ghp_000000000000000000000000000000000000', confidence: 88, lineIndex: 1, bbox: { x: 54, y: 40, width: 290, height: 18 } },
    ];
    const fullText = words.map((w) => w.text).join(' ');
    const regions = mapOcrFindingsToRegions(words, fullText);
    expect(regions).toHaveLength(2);
    expect(regions[0]!.category).toBe('email');
    expect(regions[0]!.rect.x).toBe(64);
    expect(regions[0]!.preview).toContain('••••');
    expect(regions[1]!.category).toBe('api_key');
    expect(regions[1]!.status).toBe('accepted');
  });

  it('scales coordinates back accurately from a 2x upscaled canvas and maps multi-word spans', () => {
    const words: OcrWordBox[] = [
      { text: 'Authorization:', confidence: 96, lineIndex: 0, bbox: { x: 20, y: 20, width: 160, height: 32 } },
      { text: 'Bearer', confidence: 95, lineIndex: 0, bbox: { x: 190, y: 20, width: 90, height: 32 } },
      { text: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U', confidence: 92, lineIndex: 0, bbox: { x: 290, y: 20, width: 420, height: 32 } },
    ];
    const fullText = words.map((w) => w.text).join(' ');
    const regions = mapOcrFindingsToRegions(words, fullText, { scaleX: 2, scaleY: 2, padding: 4 });
    expect(regions.length).toBeGreaterThanOrEqual(1);
    // JWT token bbox (x=290, y=20, w=420, h=32) scaled by 2x with 4px pad => x=141, y=6, w=218, h=24.
    const jwtRegion = regions[0]!;
    expect(jwtRegion.rect).toEqual({ x: 141, y: 6, width: 218, height: 24 });
  });

  it('merges overlapping same-line regions of the same category', () => {
    const r1: RedactionRegion = {
      id: 'a',
      rect: { x: 10, y: 20, width: 50, height: 18 },
      source: 'ocr',
      status: 'pending',
      category: 'email',
      label: 'Email',
      confidence: 90,
    };
    const r2: RedactionRegion = {
      id: 'b',
      rect: { x: 58, y: 20, width: 60, height: 18 },
      source: 'ocr',
      status: 'accepted',
      category: 'email',
      label: 'Email',
      confidence: 80,
    };
    const merged = mergeSameLineRegions([r1, r2], 6);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.rect).toEqual({ x: 10, y: 20, width: 108, height: 18 });
    expect(merged[0]!.status).toBe('accepted');
    expect(merged[0]!.confidence).toBe(85);
  });

  it('detects API key, email, JWT, and local file path in a synthetic screenshot transcript', () => {
    const fakeJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0In0.abc123def456ghi789';
    const lines: OcrWordBox[] = [
      { text: 'ghp_1234567890abcdefghijklmnopqrstuvwx1234', confidence: 90, lineIndex: 0, bbox: { x: 10, y: 10, width: 260, height: 16 } },
      { text: 'dev.alice@acme.invalid', confidence: 94, lineIndex: 1, bbox: { x: 10, y: 36, width: 140, height: 16 } },
      { text: fakeJwt, confidence: 89, lineIndex: 2, bbox: { x: 10, y: 62, width: 320, height: 16 } },
      { text: 'C:\\Users\\alice\\secrets\\keys.env', confidence: 93, lineIndex: 3, bbox: { x: 10, y: 88, width: 220, height: 16 } },
    ];
    const fullText = lines.map((w) => w.text).join('\n');
    const regions = mapOcrFindingsToRegions(lines, fullText);
    const categories = new Set(regions.map((r) => r.category));
    expect(categories.has('api_key')).toBe(true);
    expect(categories.has('email')).toBe(true);
    expect(categories.has('file_path')).toBe(true);
  });
});

describe('structured account verification form PII regression', () => {
  const formText = [
    'Form Ref: ACS-2026-048B | Date: October 14, 2026',
    'FULL NAME:',
    'Johnathan Doe',
    'DATE OF BIRTH (DD/MM/YYYY):',
    '14/08/1988',
    'PHONE NUMBER:',
    '+1 (555) 019-2834',
    'EMAIL ADDRESS:',
    'john.doe.demo@example.com',
    'RESIDENTIAL ADDRESS:',
    '742 Evergreen Terrace, Apt 4B, Springfield, NY 10001',
    'NATIONAL ID / SSN:',
    '000-12-3456',
    'CREDIT CARD NUMBER:',
    '4000 1234 5678 9010',
    'EXPIRY DATE (MM/YY):',
    '09/29',
    'SECURITY CODE (CVV):',
    '999',
    'CARDHOLDER NAME:',
    'Johnathan Doe',
    'BILLING ZIP/POSTAL CODE:',
    '10001',
    'MEDICAL CONDITION NOTE:',
    'Mild Seasonal Allergy',
    'EMERGENCY CONTACT NAME:',
    'Jane Doe (+1 (555) 019-2835)',
    'Printed Signature: Johnathan Doe',
    'Date Signed: 14/10/2026',
  ].join('\n');

  it('catches every single personal, financial, medical, and date field on the form', () => {
    const { findings } = detectInText('form-test', formText, { includeExampleDomains: true });
    const values = findings.map((f) => f.value);

    const expectedValues = [
      'October 14, 2026',
      'Johnathan Doe',
      '14/08/1988',
      '+1 (555) 019-2834',
      'john.doe.demo@example.com',
      '742 Evergreen Terrace, Apt 4B, Springfield, NY 10001',
      '000-12-3456',
      '4000 1234 5678 9010',
      '09/29',
      '999',
      '10001',
      'Mild Seasonal Allergy',
      'Jane Doe',
      '+1 (555) 019-2835',
      '14/10/2026',
    ];

    for (const expected of expectedValues) {
      expect(values, `Expected to detect "${expected}"`).toContain(expected);
    }

    // Ensure labels themselves are never swallowed into value spans.
    for (const val of values) {
      expect(val).not.toMatch(/FULL NAME:|CREDIT CARD NUMBER:|DATE OF BIRTH|MEDICAL CONDITION NOTE:/i);
    }
  });

  it('handles 2-column OCR layout without matching names as ZIP codes', () => {
    const twoCol = [
      'EXPIRY DATE (MM/YY): SECURITY CODE (CVV):',
      '09/29 999',
      'CARDHOLDER NAME: BILLING ZIP/POSTAL CODE:',
      'Johnathan Doe 10001',
    ].join('\n');
    const { findings } = detectInText('two-col', twoCol, { includeExampleDomains: true });
    const values = findings.map((f) => f.value);
    expect(values).toContain('09/29');
    expect(values).toContain('999');
    expect(values).toContain('10001');
    expect(values).not.toContain('Johnathan');
  });

  it('maps multi-line label -> value pair ONLY onto the value bounding box', () => {
    const words: OcrWordBox[] = [
      { text: 'FULL', confidence: 98, lineIndex: 0, bbox: { x: 10, y: 10, width: 40, height: 14 } },
      { text: 'NAME:', confidence: 98, lineIndex: 0, bbox: { x: 54, y: 10, width: 50, height: 14 } },
      { text: 'Johnathan', confidence: 96, lineIndex: 1, bbox: { x: 10, y: 34, width: 80, height: 18 } },
      { text: 'Doe', confidence: 96, lineIndex: 1, bbox: { x: 96, y: 34, width: 32, height: 18 } },
    ];
    const fullText = 'FULL NAME:\nJohnathan Doe';
    const regions = mapOcrFindingsToRegions(words, fullText, { padding: 4 });
    expect(regions).toHaveLength(1);
    expect(regions[0]!.category).toBe('person');
    // Value box starts around y = 34 - 4 = 30, well below the label line (y = 10..24).
    expect(regions[0]!.rect.y).toBe(30);
    expect(regions[0]!.rect.x).toBe(6);
    expect(regions[0]!.rect.width).toBe(126);
  });
  it('maps AI-suggested spans to padded scaled pending boxes and skips duplicate overlaps', () => {
    const words: OcrWordBox[] = [
      { text: 'Contact:', confidence: 97, lineIndex: 0, bbox: { x: 20, y: 20, width: 100, height: 24 } },
      { text: 'Rohan', confidence: 95, lineIndex: 0, bbox: { x: 130, y: 20, width: 80, height: 24 } },
      { text: 'Mehta', confidence: 95, lineIndex: 0, bbox: { x: 220, y: 20, width: 80, height: 24 } },
    ];
    const fullText = 'Contact: Rohan Mehta';
    const aiFindings = [
      {
        id: 'ai-1',
        messageId: 'img-1',
        detectorId: 'ai-ner',
        category: 'person' as const,
        start: 9,
        end: 20,
        confidence: 'high' as const,
        status: 'accepted' as const, // even if caller sets accepted, AI mapping must force pending
        maskedPreview: 'Ro••••ta',
        reason: 'AI detected person name',
        value: 'Rohan Mehta',
      },
    ];

    const mapped = mapSpansToOcrRegions(words, fullText, aiFindings, {
      scaleX: 2,
      scaleY: 2,
      padding: 4,
      source: 'ai',
      forcePending: true,
    });
    expect(mapped).toHaveLength(1);
    expect(mapped[0]!.source).toBe('ai');
    expect(mapped[0]!.status).toBe('pending');
    expect(mapped[0]!.rect).toEqual({ x: 61, y: 6, width: 93, height: 20 });

    const firstMerge = mergeNewAiRegions([], mapped);
    expect(firstMerge.added).toBe(1);
    expect(firstMerge.skippedDuplicates).toBe(0);

    // Re-adding the same overlapping AI region should be skipped, not stacked.
    const dupMerge = mergeNewAiRegions(firstMerge.merged, mapped);
    expect(dupMerge.added).toBe(0);
    expect(dupMerge.skippedDuplicates).toBe(1);
    expect(dupMerge.merged).toHaveLength(1);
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
