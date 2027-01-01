import {
  AIProviderError,
  buildContextualReviewPrompt,
  fetchWithTimeout,
  isLocalhostEndpoint,
  parseAndValidateLLMOutput,
  type AIReviewProvider,
  type AIReviewRequest,
  type AIReviewResponse,
} from '../aiProvider';

export const DEFAULT_OLLAMA_ENDPOINT = 'http://127.0.0.1:11434';
export const DEFAULT_XOLLAMA_ENDPOINT = 'http://127.0.0.1:22434';

export type OllamaApiFlavor = 'ollama' | 'openai-compat';
export type OllamaErrorKind =
  | 'invalid_endpoint'
  | 'cors_or_offline'
  | 'timeout'
  | 'not_found'
  | 'http_error'
  | 'no_models';

export interface OllamaAvailabilityResult {
  available: boolean;
  detail: string;
  models?: string[];
  apiFlavor?: OllamaApiFlavor;
  errorKind?: OllamaErrorKind;
  triedPaths?: string[];
  port?: string;
}

/**
 * Strips whitespace and trailing slashes to prevent double-slash paths like `//api/tags`.
 */
export function normalizeOllamaEndpoint(endpoint?: string): string {
  return (endpoint?.trim() || DEFAULT_OLLAMA_ENDPOINT).replace(/\/+$/, '');
}

function extractPort(baseUrl: string): string {
  try {
    const parsed = new URL(baseUrl);
    if (parsed.port) return parsed.port;
    return parsed.protocol === 'https:' ? '443' : '80';
  } catch {
    return 'unknown';
  }
}

async function readOllamaErrorDetail(res: Response): Promise<string> {
  try {
    const raw = (await res.text()).trim();
    if (!raw) return '';
    try {
      const parsed = JSON.parse(raw) as { error?: unknown; message?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        return parsed.error.trim().slice(0, 240);
      }
      if (typeof parsed.message === 'string' && parsed.message.trim()) {
        return parsed.message.trim().slice(0, 240);
      }
    } catch {
      // Plain-text body fallback below.
    }
    return raw.replace(/\s+/g, ' ').slice(0, 240);
  } catch {
    return '';
  }
}

export class OllamaProvider implements AIReviewProvider {
  readonly kind = 'ollama-local' as const;
  readonly displayName = 'Local Ollama';
  readonly isGenerativeLLM = true;

  private validateEndpoint(endpoint?: string): string {
    const clean = normalizeOllamaEndpoint(endpoint);
    if (!isLocalhostEndpoint(clean)) {
      throw new AIProviderError(
        'INVALID_ENDPOINT',
        'Ollama endpoint must point to localhost / 127.0.0.1 / [::1] to prevent unintended network transmission.',
      );
    }
    return clean;
  }

  async checkAvailability(endpoint?: string): Promise<OllamaAvailabilityResult> {
    let baseUrl: string;
    try {
      baseUrl = this.validateEndpoint(endpoint);
    } catch (err) {
      return {
        available: false,
        errorKind: 'invalid_endpoint',
        detail: err instanceof Error ? err.message : 'Invalid Ollama endpoint.',
      };
    }

    const port = extractPort(baseUrl);
    const triedPaths: string[] = ['/api/tags'];

    try {
      const tagsRes = await fetchWithTimeout(`${baseUrl}/api/tags`, { method: 'GET' }, 4_000);
      if (tagsRes.ok) {
        try {
          const data = (await tagsRes.json()) as { models?: Array<{ name?: string }> };
          if (Array.isArray(data.models)) {
            const models = data.models
              .map((m) => m.name)
              .filter((n): n is string => typeof n === 'string' && n.length > 0);
            if (models.length === 0) {
              return {
                available: false,
                errorKind: 'no_models',
                apiFlavor: 'ollama',
                port,
                triedPaths,
                detail: `Ollama is running on port ${port}, but no models are installed.`,
                models: [],
              };
            }
            return {
              available: true,
              apiFlavor: 'ollama',
              port,
              triedPaths,
              detail: `Connected via /api/tags (${models.length} model(s) installed).`,
              models,
            };
          }
        } catch {
          // Fall through to OpenAI-compatible /v1/models fallback if /api/tags wasn't valid native JSON.
        }
      } else if (tagsRes.status !== 404) {
        return {
          available: false,
          errorKind: 'http_error',
          port,
          triedPaths,
          detail: `Endpoint on port ${port} responded with HTTP ${tagsRes.status} on /api/tags.`,
        };
      }

      // Fallback: OpenAI-compatible xOllama / local server endpoint (`GET /v1/models`).
      triedPaths.push('/v1/models');
      const v1Res = await fetchWithTimeout(`${baseUrl}/v1/models`, { method: 'GET' }, 4_000);
      if (v1Res.status === 404) {
        return {
          available: false,
          errorKind: 'not_found',
          port,
          triedPaths,
          detail: `Endpoint on port ${port} returned HTTP 404 (tried /api/tags and /v1/models).`,
        };
      }
      if (!v1Res.ok) {
        return {
          available: false,
          errorKind: 'http_error',
          port,
          triedPaths,
          detail: `Endpoint on port ${port} responded with HTTP ${v1Res.status} on /v1/models.`,
        };
      }

      const v1Data = (await v1Res.json()) as { data?: Array<{ id?: string }> };
      const models = (v1Data.data ?? [])
        .map((m) => m.id)
        .filter((n): n is string => typeof n === 'string' && n.length > 0);
      if (models.length === 0) {
        return {
          available: false,
          errorKind: 'no_models',
          apiFlavor: 'openai-compat',
          port,
          triedPaths,
          detail: `Server on port ${port} responded on /v1/models, but no models were listed.`,
          models: [],
        };
      }
      return {
        available: true,
        apiFlavor: 'openai-compat',
        port,
        triedPaths,
        detail: `Connected via /v1/models (${models.length} model(s) available).`,
        models,
      };
    } catch (err) {
      if (err instanceof AIProviderError && err.code === 'TIMEOUT') {
        return {
          available: false,
          errorKind: 'timeout',
          port,
          triedPaths,
          detail: `Timed out reaching local server on port ${port} (${baseUrl}).`,
        };
      }
      return {
        available: false,
        errorKind: 'cors_or_offline',
        port,
        triedPaths,
        detail: `Could not reach port ${port} (${baseUrl}). Ensure Ollama/xOllama is running and allows this browser origin via OLLAMA_ORIGINS.`,
      };
    }
  }

  async analyze(request: AIReviewRequest): Promise<AIReviewResponse> {
    const baseUrl = this.validateEndpoint(request.endpoint);
    const modelId = request.modelId.trim();
    if (!modelId) {
      throw new AIProviderError('MODEL_NOT_INSTALLED', 'Select an installed Ollama model first.');
    }

    const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    request.onProgress?.({ stage: 'analyzing', message: `Analyzing with local Ollama (${modelId})…` });

    const { system, userPayload } = buildContextualReviewPrompt(request.messages);

    const sendChat = async (includeJsonFormat: boolean): Promise<Response> => {
      const body: Record<string, unknown> = {
        model: modelId,
        stream: false,
        options: { temperature: 0 },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userPayload },
        ],
      };
      if (includeJsonFormat) {
        body.format = 'json';
      }
      return fetchWithTimeout(
        `${baseUrl}/api/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
        request.timeoutMs ?? 90_000,
        request.signal,
      );
    };

    let res: Response;
    try {
      res = await sendChat(true);
    } catch (err) {
      if (err instanceof AIProviderError) throw err;
      throw new AIProviderError(
        'CONNECTION_REFUSED',
        `Could not reach local Ollama (${baseUrl}). Check that it is running and check CORS / OLLAMA_ORIGINS.`,
        true,
      );
    }

    if (res.status === 404) {
      throw new AIProviderError('MODEL_NOT_INSTALLED', `Model "${modelId}" is not installed in Ollama.`);
    }

    if (!res.ok) {
      const detail = await readOllamaErrorDetail(res);
      if ((res.status === 400 || res.status === 500) && /\bformat\b/i.test(detail)) {
        try {
          res = await sendChat(false);
        } catch (err) {
          if (err instanceof AIProviderError) throw err;
          throw new AIProviderError(
            'CONNECTION_REFUSED',
            `Could not reach local Ollama (${baseUrl}). Check that it is running and check CORS / OLLAMA_ORIGINS.`,
            true,
          );
        }
        if (res.status === 404) {
          throw new AIProviderError('MODEL_NOT_INSTALLED', `Model "${modelId}" is not installed in Ollama.`);
        }
        if (!res.ok) {
          const retryDetail = await readOllamaErrorDetail(res);
          throw new AIProviderError(
            'UNKNOWN',
            retryDetail
              ? `Ollama returned HTTP ${res.status}: ${retryDetail}`
              : `Ollama returned HTTP ${res.status}.`,
            res.status >= 500,
          );
        }
      } else {
        throw new AIProviderError(
          'UNKNOWN',
          detail
            ? `Ollama returned HTTP ${res.status}: ${detail}`
            : `Ollama returned HTTP ${res.status}.`,
          res.status >= 500,
        );
      }
    }

    const payload = (await res.json()) as { message?: { content?: string } };
    const rawContent = payload.message?.content ?? '';
    const { findings, rejectedHallucinations } = parseAndValidateLLMOutput(
      rawContent,
      request.messages,
      this.kind,
      this.displayName,
      modelId,
    );

    const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    request.onProgress?.({ stage: 'done', message: `Ollama review complete (${findings.length} suggestion(s)).` });

    return {
      findings,
      rejectedHallucinations,
      providerName: this.displayName,
      modelId,
      durationMs: Math.round(endMs - startMs),
      backend: 'ollama-http-local',
    };
  }
}
