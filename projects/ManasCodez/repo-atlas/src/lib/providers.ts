import { z } from 'zod'
import { RateLimit, checkLimit, observeLimit } from './limits'
import { get, readonly, writable } from 'svelte/store'
const attempts = writable(0)
export const geminiAttempts = readonly(attempts)
export class BlockedContent extends Error {}
const safetySettings = ['HARASSMENT', 'HATE_SPEECH', 'SEXUALLY_EXPLICIT', 'DANGEROUS_CONTENT'].map(
  (name) => ({ category: 'HARM_CATEGORY_' + name, threshold: 'BLOCK_MEDIUM_AND_ABOVE' }),
)
export const ModelSettings = z.object({
  provider: z.enum(['Ollama', 'Gemini', 'WebLLM']),
  model: z.string().min(1),
  endpoint: z.string(),
  thinking: z.enum(['auto', 'default', 'on', 'off']),
  budget: z.number().int().min(3072).max(32768).optional(),
  cloudLimit: z.number().int().nonnegative().optional(),
  seconds: z.number().min(5).max(1800),
})
export type Settings = z.infer<typeof ModelSettings>
export const defaults: Settings = {
  provider: 'Ollama',
  model: '',
  endpoint: 'http://localhost:11434',
  thinking: 'auto',
  budget: 8192,
  cloudLimit: 0,
  seconds: 180,
}
type Options = {
  stream?: (text: string) => void
  paths?: string[]
  settings: Settings
  key: string
  signal: AbortSignal
  progress: (s: string) => void
}
type Reply = { text: string; input?: number; output?: number; loadMs?: number }
export type Provider = {
  models: (o: Options) => Promise<string[]>
  generate: (o: Options, prompt: string) => Promise<Reply>
}
async function request(o: Options, path: string, body?: unknown) {
  const cloud = o.settings.provider === 'Gemini'
  if (cloud && !o.key) throw Error('Enter your Gemini API key.')
  const url = new URL(cloud ? 'https://generativelanguage.googleapis.com/v1beta' : o.settings.endpoint)
  if (
    !cloud &&
    (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password)
  )
    throw Error('Use a loopback Ollama endpoint.')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (cloud) headers['x-goog-api-key'] = o.key
  o.signal.throwIfAborted()
  checkLimit(url.origin, o.settings.provider)
  if (cloud && body) {
    const cap = o.settings.cloudLimit
    if (cap && get(attempts) >= cap)
      throw new RateLimit('Gemini request cap reached. Review your session limit in model settings.')
    attempts.update((n) => n + 1)
  }
  const r = await fetch(url.origin + (cloud ? '/v1beta' : '') + path, {
    headers,
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
    signal: o.signal,
    redirect: 'error',
    credentials: 'omit',
  }).catch(() => {
    throw Error(
      cloud
        ? 'Check connectivity and Gemini availability.'
        : 'Cannot reach Ollama. Open “Set up Ollama” in Model settings to check local network access and OLLAMA_ORIGINS.',
    )
  })
  observeLimit(r, url.origin, o.settings.provider)
  if (!r.ok)
    throw Error(
      o.settings.provider + ' returned ' + r.status + '. Check model access, configuration and quota.',
    )
  if (path === '/api/chat' && o.stream && r.body && r.headers.get('content-type')?.includes('ndjson')) {
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = '',
      text = '',
      previous = ''
    while (true) {
      const { value, done } = await reader.read()
      o.signal.throwIfAborted()
      buffer += value || ''
      const lines = buffer.split('\n')
      buffer = done ? '' : lines.pop()!
      for (const line of lines) {
        if (!line.trim()) continue
        const chunk = JSON.parse(line)
        if (chunk.error) throw Error('Model stopped before completion.')
        text += chunk.message?.content || ''
        const facts = [...text.matchAll(/"fact"\s*:\s*"((?:[^"\\]|\\.)*)"/g)]
        const last = facts.at(-1)?.[1]
        if (last && last !== previous) {
          previous = last
          o.stream(last)
        }
        if (chunk.done) return { ...chunk, message: { content: text } }
      }
      if (done) throw Error('Incomplete model stream. Retry.')
    }
  }
  return r.json()
}
const ollama: Provider = {
  async models(o) {
    return (await request(o, '/api/tags')).models.map((m: { name: string }) => m.name)
  },
  async generate(o, prompt) {
    const { model } = o.settings
    // Qwen 3.5 may spend the entire structured response budget on reasoning.
    const thinking =
      o.settings.thinking === 'auto'
        ? /(?:^|\/)qwen3\.5(?:$|:|-)/i.test(model)
          ? 'off'
          : 'default'
        : o.settings.thinking
    const r = await request(o, '/api/chat', {
      model,
      messages: [{ role: 'user', content: prompt }],
      stream: !!o.stream,
      format: 'json',
      ...(thinking === 'default' ? {} : { think: thinking === 'on' }),
      options: {
        temperature: 0,
        num_ctx: o.settings.budget || 8192,
        num_predict:
          thinking === 'on' ? Math.min(3072, Math.floor((o.settings.budget || 8192) / 2)) : 1024,
      },
    })
    if (!r.message?.content?.trim()) {
      if (r.done_reason === 'length' || r.eval_count >= 1024)
        throw Error(
          'Ollama reached its output limit before answering. ' +
            (thinking === 'off'
              ? 'Try a narrower question.'
              : 'Select Thinking off in AI settings and retry.'),
        )
      throw Error('Ollama returned no answer text. Check the selected model and retry.')
    }
    return {
      text: r.message.content,
      input: r.prompt_eval_count,
      output: r.eval_count,
      loadMs: r.load_duration / 1e6,
    }
  },
}
const gemini: Provider = {
  async models(o) {
    const r = await request(o, '/models?pageSize=1000')
    return r.models
      .filter(
        (m: { name: string; supportedGenerationMethods: string[] }) =>
          m.name.startsWith('models/gemini-') &&
          m.supportedGenerationMethods?.includes('generateContent'),
      )
      .map((m: { name: string; inputTokenLimit?: number }) => {
        const id = m.name.slice(7)
        if (m.inputTokenLimit) contextLimits.set(id, m.inputTokenLimit)
        return id
      })
  },
  async generate(o, prompt) {
    const r = await request(o, '/models/' + encodeURIComponent(o.settings.model) + ':generateContent', {
      safetySettings,
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0, responseMimeType: 'application/json', maxOutputTokens: 1024 },
    })
    const candidate = r.candidates?.[0]
    if (
      r.promptFeedback?.blockReason ||
      ['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'RECITATION', 'IMAGE_SAFETY'].includes(
        candidate?.finishReason,
      ) ||
      candidate?.safetyRatings?.some((rating: { blocked?: boolean }) => rating.blocked)
    )
      throw new BlockedContent(
        'Gemini blocked this request or answer. Review the selected source and ask a different question.',
      )
    return {
      text: r.candidates?.[0]?.content?.parts?.[0]?.text || '',
      input: r.usageMetadata?.promptTokenCount,
      output: r.usageMetadata?.candidatesTokenCount,
    }
  },
}
let engine: import('@mlc-ai/web-llm').MLCEngine | undefined,
  loaded = ''
async function browserModels() {
  if (!('gpu' in navigator)) throw Error('WebGPU is unavailable. Try a WebGPU browser or Ollama.')
  const { default: webModule } = await import('@mlc-ai/web-llm?url')
  return import(/* @vite-ignore */ webModule) as Promise<typeof import('@mlc-ai/web-llm')>
}
export const contextLimits = new Map<string, number>()
export const memory = new Map<string, number>()
const web: Provider = {
  async models() {
    return (await browserModels()).prebuiltAppConfig.model_list
      .filter((m) => /Instruct|Qwen3-|[Cc]hat/.test(m.model_id))
      .map((m) => {
        memory.set(m.model_id, m.vram_required_MB || 0)
        return m.model_id
      })
  },
  async generate(o, prompt) {
    const lib = await browserModels(),
      model = o.settings.model,
      t = performance.now()
    if (!lib.prebuiltAppConfig.model_list.some((m) => m.model_id === model))
      throw Error('Choose a model from the WebLLM list.')
    if (loaded !== model || !engine) {
      await engine?.unload()
      loaded = ''
      engine = new lib.MLCEngine({ initProgressCallback: (p) => o.progress(p.text) })
      await engine.reload(model, { context_window_size: 8192 })
      loaded = model
    }
    o.signal.throwIfAborted()
    const instance = engine,
      stop = () => void instance.interruptGenerate()
    const loadMs = performance.now() - t
    o.signal.addEventListener('abort', stop, { once: true })
    try {
      o.progress('Generating locally')
      const r = await instance.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        temperature: 0,
        max_tokens: 1024,
        response_format: {
          type: 'json_object',
          schema: JSON.stringify({
            type: 'object',
            properties: {
              reference: { type: 'string', enum: o.paths },
              fact: { type: 'string', minLength: 1, maxLength: 220 },
              interpretation: { type: 'string', maxLength: 180 },
            },
            required: ['reference', 'fact', 'interpretation'],
            additionalProperties: false,
          }),
        },
      })
      return {
        text: r.choices[0].message.content || '',
        input: r.usage?.prompt_tokens,
        output: r.usage?.completion_tokens,
        loadMs,
      }
    } finally {
      o.signal.removeEventListener('abort', stop)
    }
  },
}
export const providers: Record<Settings['provider'], Provider> = {
  Ollama: ollama,
  Gemini: gemini,
  WebLLM: web,
}
