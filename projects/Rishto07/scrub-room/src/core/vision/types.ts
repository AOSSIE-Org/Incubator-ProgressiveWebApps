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
  source: 'ocr' | 'ai' | 'manual';
  status: ReviewStatus;
  category: FindingCategory | 'manual';
  label: string;
  confidence?: number;
  /** Masked preview snippet (never exposes raw secret value in UI). */
  preview?: string;
}

export interface OcrWordBox {
  text: string;
  confidence: number;
  bbox: PixelRect;
  lineIndex?: number;
}

export interface OcrResult {
  text: string;
  confidence: number;
  words: OcrWordBox[];
  durationMs: number;
  language: string;
  /** Scale factor applied to width/height during OCR preprocessing (e.g. 2 means coords are 2× original). */
  scaleX?: number;
  scaleY?: number;
  /** Whether image colors were inverted before OCR to improve dark-mode screenshot recognition. */
  inverted?: boolean;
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
