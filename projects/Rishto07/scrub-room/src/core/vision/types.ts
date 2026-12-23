import type { FindingCategory, ReviewStatus } from '../types';

export type SupportedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

export type MaskMode = 'opaque' | 'pixelate';

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RedactionRegion {
  id: string;
  rect: PixelRect;
  source: 'ocr' | 'manual';
  status: ReviewStatus;
  category: FindingCategory | 'manual';
  label: string;
  confidence?: number;
}

export interface OcrWordBox {
  text: string;
  confidence: number;
  bbox: PixelRect;
}

export interface OcrResult {
  text: string;
  confidence: number;
  words: OcrWordBox[];
  durationMs: number;
  language: string;
}

export interface ScreenshotItem {
  id: string;
  name: string;
  mimeType: SupportedImageMime;
  width: number;
  height: number;
  /** Object URL for preview only — never included in sanitized export archives. */
  previewUrl: string;
  file: File;
  regions: RedactionRegion[];
  ocrResult?: OcrResult;
}
