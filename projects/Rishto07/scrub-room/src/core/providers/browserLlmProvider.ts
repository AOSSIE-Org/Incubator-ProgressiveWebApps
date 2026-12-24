import {
  AIProviderError,
  buildContextualReviewPrompt,
  parseAndValidateLLMOutput,
  type AIReviewProvider,
  type AIReviewRequest,
  type AIReviewResponse,
} from '../aiProvider';
import { detectWebGpuSupport } from './browserProvider';

export const BROWSER_LLM_MODEL_ID = 'onnx-community/Qwen2.5-0.5B-Instruct';
export const BROWSER_LLM_EST_MB = 390;

type TextGenPipelineFn = (
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  options?: { max_new_tokens?: number; do_sample?: boolean; temperature?: number },
) => Promise<Array<{ generated_text?: Array<{ role: string; content: string }> | string }>>;

/**
 * Genuine instruction-tuned Browser LLM via @huggingface/transformers (ONNX Runtime Web).
 * Explicitly distinct from BrowserNerProvider (isGenerativeLLM = true).
 */
export class BrowserLlmProvider implements AIReviewProvider {
  readonly kind = 'browser-local' as const;
  readonly displayName = 'In-Browser LLM (Qwen2.5-0.5B)';
  readonly isGenerativeLLM = true;

  private pipelineInstance: TextGenPipelineFn | null = null;
  private activeBackend: string | null = null;

  async checkAvailability(): Promise<{ available: boolean; detail: string; models?: string[] }> {
    const hasGpu = await detectWebGpuSupport();
    const backend = hasGpu ? 'WebGPU available (WASM fallback ready)' : 'WASM CPU backend (slower for LLM)';
    return {
      available: true,
      detail: `${backend} · Downloads ~${BROWSER_LLM_EST_MB} MB quantized instruction-tuned LLM only after explicit consent.`,
      models: [BROWSER_LLM_MODEL_ID],
    };
  }

  dispose(): void {
    this.pipelineInstance = null;
    this.activeBackend = null;
  }

  async analyze(request: AIReviewRequest): Promise<AIReviewResponse> {
    if (request.signal?.aborted) {
      throw new AIProviderError('CANCELLED', 'Browser LLM scan cancelled.');
    }

    const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const modelId = request.modelId || BROWSER_LLM_MODEL_ID;

    if (!this.pipelineInstance) {
      const hasGpu = await detectWebGpuSupport();
      const device = hasGpu ? 'webgpu' : 'wasm';
      const dtype = hasGpu ? 'q4f16' : 'q4';
      request.onProgress?.({
        stage: 'downloading',
        message: `Loading ${modelId} (~${BROWSER_LLM_EST_MB} MB, ${dtype}) on ${device}…`,
        progressPct: 0,
      });

      try {
        const transformers = await import('@huggingface/transformers');
        transformers.env.allowLocalModels = false;
        const pipe = (await transformers.pipeline('text-generation', modelId, {
          device,
          dtype,
          progress_callback: (info: { status?: string; progress?: number }) => {
            if (typeof info.progress === 'number') {
              request.onProgress?.({
                stage: 'downloading',
                message: `Downloading ${modelId} (${Math.round(info.progress)}%)…`,
                progressPct: Math.round(info.progress),
              });
            }
          },
        })) as unknown as TextGenPipelineFn;
        this.pipelineInstance = pipe;
        this.activeBackend = `${device}:${dtype}`;
      } catch (err) {
        throw new AIProviderError(
          'UNKNOWN',
          `Failed to load in-browser LLM (${modelId}): ${err instanceof Error ? err.message : 'unknown error'}`,
        );
      }
    }

    request.onProgress?.({
      stage: 'analyzing',
      message: `Generating contextual review on-device (${this.activeBackend ?? 'wasm'})…`,
    });

    const { system, userPayload } = buildContextualReviewPrompt(request.messages);
    const outputs = await this.pipelineInstance(
      [
        { role: 'system', content: system },
        { role: 'user', content: userPayload },
      ],
      { max_new_tokens: 512, do_sample: false },
    );

    if (request.signal?.aborted) {
      throw new AIProviderError('CANCELLED', 'Browser LLM scan cancelled.');
    }

    const first = outputs[0]?.generated_text;
    let rawReply = '';
    if (Array.isArray(first)) {
      const assistantMsg = first[first.length - 1];
      rawReply = assistantMsg?.content ?? '';
    } else if (typeof first === 'string') {
      rawReply = first;
    }

    const { findings, rejectedHallucinations } = parseAndValidateLLMOutput(
      rawReply,
      request.messages,
      this.kind,
      this.displayName,
      modelId,
    );

    const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    request.onProgress?.({
      stage: 'done',
      message: `In-browser LLM complete (${findings.length} suggestion(s)).`,
    });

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
