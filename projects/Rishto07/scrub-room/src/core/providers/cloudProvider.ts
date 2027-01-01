import {
  AIProviderError,
  buildContextualReviewPrompt,
  fetchWithTimeout,
  parseAndValidateLLMOutput,
  type AIReviewProvider,
  type AIReviewRequest,
  type AIReviewResponse,
} from '../aiProvider';

export type CloudVendor = 'openai' | 'gemini';

export interface CloudProviderConfig {
  vendor: CloudVendor;
  defaultModel: string;
  endpointHost: string;
  label: string;
}

export const CLOUD_VENDORS: Record<CloudVendor, CloudProviderConfig> = {
  openai: {
    vendor: 'openai',
    defaultModel: 'gpt-4o-mini',
    endpointHost: 'https://api.openai.com',
    label: 'OpenAI API (BYOK)',
  },
  gemini: {
    vendor: 'gemini',
    defaultModel: 'gemini-2.0-flash',
    endpointHost: 'https://generativelanguage.googleapis.com',
    label: 'Google Gemini API (BYOK)',
  },
};

export class CloudByokProvider implements AIReviewProvider {
  readonly kind = 'cloud-byok' as const;
  readonly isGenerativeLLM = true;
  readonly vendor: CloudVendor;

  constructor(vendor: CloudVendor) {
    this.vendor = vendor;
  }

  get displayName(): string {
    return CLOUD_VENDORS[this.vendor].label;
  }

  async checkAvailability(): Promise<{ available: boolean; detail: string; models?: string[] }> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { available: false, detail: 'Browser is offline. Cloud BYOK is unavailable.' };
    }
    return {
      available: true,
      detail: 'Requires user-supplied API key and explicit payload consent before each request.',
      models: [CLOUD_VENDORS[this.vendor].defaultModel],
    };
  }

  async analyze(request: AIReviewRequest): Promise<AIReviewResponse> {
    if (!request.userConfirmedPayload) {
      throw new AIProviderError(
        'CONSENT_REQUIRED',
        'Cloud transmission blocked: explicit user payload approval is required for every call.',
      );
    }

    const apiKey = request.apiKey?.trim() ?? '';
    if (!apiKey) {
      throw new AIProviderError('UNAUTHORIZED', 'Enter an API key in memory before running cloud review.');
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new AIProviderError('OFFLINE', 'Cannot call cloud API while offline.');
    }

    const modelId = request.modelId.trim() || CLOUD_VENDORS[this.vendor].defaultModel;
    const { system, userPayload } = buildContextualReviewPrompt(request.messages);
    const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    request.onProgress?.({ stage: 'analyzing', message: `Sending approved payload to ${this.displayName}…` });

    let rawContent = '';
    if (this.vendor === 'openai') {
      const res = await fetchWithTimeout(
        'https://api.openai.com/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: modelId,
            temperature: 0,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: userPayload },
            ],
          }),
        },
        request.timeoutMs ?? 60_000,
        request.signal,
      );
      if (res.status === 401 || res.status === 403) {
        throw new AIProviderError('UNAUTHORIZED', 'Cloud API rejected the supplied key.');
      }
      if (!res.ok) {
        throw new AIProviderError('UNKNOWN', `OpenAI returned HTTP ${res.status}.`, res.status >= 500);
      }
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      rawContent = data.choices?.[0]?.message?.content ?? '';
    } else {
      const safeModel = encodeURIComponent(modelId);
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${safeModel}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: 'user', parts: [{ text: userPayload }] }],
            generationConfig: {
              temperature: 0,
              responseMimeType: 'application/json',
            },
          }),
        },
        request.timeoutMs ?? 60_000,
        request.signal,
      );
      if (res.status === 401 || res.status === 403) {
        throw new AIProviderError('UNAUTHORIZED', 'Gemini API rejected the supplied key.');
      }
      if (!res.ok) {
        throw new AIProviderError('UNKNOWN', `Gemini returned HTTP ${res.status}.`, res.status >= 500);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawContent = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    }

    const { findings, rejectedHallucinations } = parseAndValidateLLMOutput(
      rawContent,
      request.messages,
      this.kind,
      this.displayName,
      modelId,
    );

    const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    request.onProgress?.({ stage: 'done', message: `Cloud review complete (${findings.length} suggestion(s)).` });

    return {
      findings,
      rejectedHallucinations,
      providerName: this.displayName,
      modelId,
      durationMs: Math.round(endMs - startMs),
      backend: `${this.vendor}-https-byok`,
    };
  }
}
