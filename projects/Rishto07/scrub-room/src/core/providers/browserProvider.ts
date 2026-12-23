import { maskPreview } from '../detectors';
import {
  AIProviderError,
  type AIReviewProvider,
  type AIReviewRequest,
  type AIReviewResponse,
} from '../aiProvider';
import type { Finding, FindingCategory } from '../types';

export const BROWSER_NER_MODEL_ID = 'Xenova/bert-base-NER';
export const BROWSER_NER_EST_MB = 108;

interface NerEntity {
  entity_group?: string;
  entity?: string;
  word: string;
  score: number;
  start?: number;
  end?: number;
}

type NerPipelineFn = (
  text: string,
  options?: { aggregation_strategy?: 'simple' | 'first' | 'average' | 'max' },
) => Promise<NerEntity[]>;

function mapNerCategory(rawLabel: string): FindingCategory | null {
  const l = rawLabel.toUpperCase();
  if (l.includes('PER')) return 'person';
  if (l.includes('ORG')) return 'organization';
  if (l.includes('LOC')) return 'location';
  return null;
}

const WORD_CHAR_RE = /[\p{L}\p{N}_'-]/u;

function expandToWordBoundaries(text: string, start: number, end: number): [number, number] {
  let s = Math.max(0, start);
  let e = Math.min(text.length, end);
  while (s > 0 && WORD_CHAR_RE.test(text[s - 1] ?? '')) {
    s -= 1;
  }
  while (e < text.length && WORD_CHAR_RE.test(text[e] ?? '')) {
    e += 1;
  }
  // Trim accidental surrounding whitespace
  while (s < e && /\s/.test(text[s] ?? '')) s += 1;
  while (e > s && /\s/.test(text[e - 1] ?? '')) e -= 1;
  return [s, e];
}

/**
 * Safely aligns an NER entity back to exact UTF-16 offsets in source text.
 * Never trusts model offsets blindly: verifies substring match and expands
 * partial WordPiece tokens to full word boundaries. Returns null if ambiguous.
 */
export function alignNerEntityToSource(
  text: string,
  rawWord: string,
  hintStart?: number,
  hintEnd?: number,
  usedRanges: Array<[number, number]> = [],
): [number, number] | null {
  // Collapse WordPiece continuation markers like "Pri ##ya Desh ##mukh" -> "Priya Deshmukh"
  const clean = rawWord.replace(/\s+##/g, '').replace(/^##/, '').trim();
  if (clean.length < 2) return null;

  const overlapsUsed = (s: number, e: number) =>
    usedRanges.some(([us, ue]) => s < ue && e > us);

  // 1. Validate model-provided hint offsets first.
  if (typeof hintStart === 'number' && typeof hintEnd === 'number' && hintStart >= 0 && hintEnd > hintStart && hintEnd <= text.length) {
    const [es, ee] = expandToWordBoundaries(text, hintStart, hintEnd);
    const slice = text.slice(es, ee);
    if (
      slice.length >= clean.length &&
      slice.toLowerCase().includes(clean.toLowerCase()) &&
      !overlapsUsed(es, ee)
    ) {
      return [es, ee];
    }
  }

  // 2. Fallback: exact case-insensitive substring search in source text.
  const lowerText = text.toLowerCase();
  const lowerNeedle = clean.toLowerCase();
  let searchFrom = 0;
  const candidates: Array<[number, number]> = [];

  while (searchFrom < lowerText.length) {
    const idx = lowerText.indexOf(lowerNeedle, searchFrom);
    if (idx === -1) break;
    const [es, ee] = expandToWordBoundaries(text, idx, idx + clean.length);
    if (!overlapsUsed(es, ee)) {
      candidates.push([es, ee]);
    }
    searchFrom = idx + lowerNeedle.length;
  }

  if (candidates.length === 0) return null;

  // Prefer the candidate closest to hintStart if available; otherwise first unused match.
  if (typeof hintStart === 'number' && candidates.length > 1) {
    candidates.sort((a, b) => Math.abs(a[0] - hintStart) - Math.abs(b[0] - hintStart));
  }
  return candidates[0]!;
}

export async function detectWebGpuSupport(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { gpu?: { requestAdapter?: () => Promise<unknown> } };
  if (!nav.gpu || typeof nav.gpu.requestAdapter !== 'function') return false;
  try {
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

export async function clearBrowserModelCache(): Promise<void> {
  if (typeof caches === 'undefined') return;
  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((k) => k.toLowerCase().includes('transformers') || k.toLowerCase().includes('onnx'))
      .map((k) => caches.delete(k)),
  );
}

export function isLikelyMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/**
 * Real on-device NER token classifier via @huggingface/transformers (ONNX Runtime Web).
 * Clearly marked isGenerativeLLM = false so the UI never misrepresents it as an LLM.
 */
export class BrowserNerProvider implements AIReviewProvider {
  readonly kind = 'browser-local' as const;
  readonly displayName = 'In-Browser NER (ONNX)';
  readonly isGenerativeLLM = false;

  private pipelineInstance: NerPipelineFn | null = null;
  private activeBackend: string | null = null;

  async checkAvailability(): Promise<{ available: boolean; detail: string; models?: string[] }> {
    const hasGpu = await detectWebGpuSupport();
    const backendNote = hasGpu ? 'WebGPU available (WASM fallback ready)' : 'WASM CPU backend';
    return {
      available: true,
      detail: `${backendNote} · Downloads ~${BROWSER_NER_EST_MB} MB quantized NER model only after consent.`,
      models: [BROWSER_NER_MODEL_ID],
    };
  }

  dispose(): void {
    this.pipelineInstance = null;
    this.activeBackend = null;
  }

  async analyze(request: AIReviewRequest): Promise<AIReviewResponse> {
    if (request.signal?.aborted) {
      throw new AIProviderError('CANCELLED', 'Browser NER scan cancelled.');
    }

    const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const modelId = request.modelId || BROWSER_NER_MODEL_ID;

    if (!this.pipelineInstance) {
      const hasGpu = await detectWebGpuSupport();
      const device = hasGpu ? 'webgpu' : 'wasm';
      request.onProgress?.({
        stage: 'downloading',
        message: `Loading ${modelId} (~${BROWSER_NER_EST_MB} MB) on ${device}…`,
        progressPct: 0,
      });

      try {
        const transformers = await import('@huggingface/transformers');
        transformers.env.allowLocalModels = false;
        const pipe = (await transformers.pipeline('token-classification', modelId, {
          device,
          dtype: 'q8',
          progress_callback: (info: { status?: string; progress?: number }) => {
            if (typeof info.progress === 'number') {
              request.onProgress?.({
                stage: 'downloading',
                message: `Downloading ${modelId} (${Math.round(info.progress)}%)…`,
                progressPct: Math.round(info.progress),
              });
            }
          },
        })) as unknown as NerPipelineFn;
        this.pipelineInstance = pipe;
        this.activeBackend = device;
      } catch {
        // Fallback to WASM if WebGPU fails during initialization.
        if (device === 'webgpu') {
          try {
            const transformers = await import('@huggingface/transformers');
            const pipe = (await transformers.pipeline('token-classification', modelId, {
              device: 'wasm',
              dtype: 'q8',
            })) as unknown as NerPipelineFn;
            this.pipelineInstance = pipe;
            this.activeBackend = 'wasm';
          } catch (fallbackErr) {
            throw new AIProviderError(
              'UNKNOWN',
              `Failed to load in-browser NER model: ${fallbackErr instanceof Error ? fallbackErr.message : 'unknown error'}`,
            );
          }
        } else {
          throw new AIProviderError('UNKNOWN', 'Failed to load in-browser NER model.');
        }
      }
    }

    request.onProgress?.({ stage: 'analyzing', message: `Running on-device NER (${this.activeBackend ?? 'wasm'})…` });

    const findings: Finding[] = [];
    let rejectedHallucinations = 0;

    for (const msg of request.messages) {
      if (request.signal?.aborted) {
        throw new AIProviderError('CANCELLED', 'Browser NER scan cancelled.');
      }
      const chunk = msg.content.slice(0, 6_000);
      const entities = await this.pipelineInstance(chunk, { aggregation_strategy: 'simple' });
      const usedRanges: Array<[number, number]> = [];

      for (let i = 0; i < entities.length; i += 1) {
        const ent = entities[i]!;
        const category = mapNerCategory(ent.entity_group ?? ent.entity ?? '');
        if (!category || ent.score < 0.65) continue;

        const aligned = alignNerEntityToSource(chunk, ent.word, ent.start, ent.end, usedRanges);
        if (!aligned) {
          rejectedHallucinations += 1;
          continue;
        }
        const [start, end] = aligned;
        usedRanges.push([start, end]);

        const slice = msg.content.slice(start, end);
        findings.push({
          id: `${msg.id}:ner:${i}:${start}:${end}`,
          messageId: msg.id,
          detectorId: `browser-ner:${modelId}`,
          category,
          start,
          end,
          confidence: ent.score >= 0.85 ? 'high' : 'medium',
          status: 'pending',
          maskedPreview: maskPreview(slice),
          reason: `On-device NER entity (${ent.entity_group ?? ent.entity ?? category})`,
          value: slice,
          provenance: {
            kind: 'browser-local',
            providerName: this.displayName,
            modelId,
            stale: false,
          },
        });
      }
    }

    const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    request.onProgress?.({ stage: 'done', message: `In-browser NER complete (${findings.length} suggestion(s)).` });

    return {
      findings,
      rejectedHallucinations,
      providerName: this.displayName,
      modelId,
      durationMs: Math.round(endMs - startMs),
      backend: this.activeBackend ?? 'wasm',
    };
  }
}
