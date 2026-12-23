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

export class OllamaProvider implements AIReviewProvider {
  readonly kind = 'ollama-local' as const;
  readonly displayName = 'Local Ollama';
  readonly isGenerativeLLM = true;

  private validateEndpoint(endpoint?: string): string {
    const clean = (endpoint?.trim() || DEFAULT_OLLAMA_ENDPOINT).replace(/\/+$/, '');
    if (!isLocalhostEndpoint(clean)) {
      throw new AIProviderError(
        'INVALID_ENDPOINT',
        'Ollama endpoint must point to localhost / 127.0.0.1 / [::1] to prevent unintended network transmission.',
      );
    }
    return clean;
  }

  async checkAvailability(endpoint?: string): Promise<{ available: boolean; detail: string; models?: string[] }> {
    let baseUrl: string;
    try {
      baseUrl = this.validateEndpoint(endpoint);
    } catch (err) {
      return { available: false, detail: err instanceof Error ? err.message : 'Invalid Ollama endpoint.' };
    }

    try {
      const res = await fetchWithTimeout(`${baseUrl}/api/tags`, { method: 'GET' }, 4_000);
      if (!res.ok) {
        return { available: false, detail: `Ollama responded with HTTP ${res.status}.` };
      }
      const data = (await res.json()) as { models?: Array<{ name?: string }> };
      const models = (data.models ?? [])
        .map((m) => m.name)
        .filter((n): n is string => typeof n === 'string' && n.length > 0);
      if (models.length === 0) {
        return { available: false, detail: 'Ollama is running, but no models are installed.', models: [] };
      }
      return { available: true, detail: `Connected (${models.length} model(s) installed).`, models };
    } catch {
      return {
        available: false,
        detail:
          'Could not connect to local Ollama. Ensure Ollama is running and allows this browser origin (OLLAMA_ORIGINS).',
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

    let res: Response;
    try {
      res = await fetchWithTimeout(
        `${baseUrl}/api/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelId,
            stream: false,
            format: 'json',
            options: { temperature: 0 },
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: userPayload },
            ],
          }),
        },
        request.timeoutMs ?? 90_000,
        request.signal,
      );
    } catch (err) {
      if (err instanceof AIProviderError) throw err;
      throw new AIProviderError(
        'CONNECTION_REFUSED',
        'Could not reach local Ollama. Check that it is running and check CORS / OLLAMA_ORIGINS.',
        true,
      );
    }

    if (res.status === 404) {
      throw new AIProviderError('MODEL_NOT_INSTALLED', `Model "${modelId}" is not installed in Ollama.`);
    }
    if (!res.ok) {
      throw new AIProviderError('UNKNOWN', `Ollama returned HTTP ${res.status}.`, res.status >= 500);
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
