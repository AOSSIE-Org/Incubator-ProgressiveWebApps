<script lang="ts">
  import Dialog from './Dialog.svelte'
  import { context, validate, cacheKey, browserRequest, fromExcerpt } from './ai'
  import { defaults, ModelSettings, providers, memory } from './providers'
  import type { Graph, Ref } from './analyze'
  import type { Workspace } from './storage'
  let {
    w,
    online,
    provider = $bindable(),
  }: { w?: Workspace; online: boolean; provider: string } = $props()
  let settings = $state({ ...defaults }),
    key = $state(''),
    models = $state<string[]>([]),
    shown = $state(false),
    request = $state.raw<ReturnType<typeof context>>(),
    result = $state.raw<ReturnType<typeof validate>>(),
    message = $state(''),
    error = $state(''),
    busy = $state(false),
    seconds = $state(0)
  let controller: AbortController, source: (r: Ref) => void
  let browser = $derived(request && settings.provider === 'WebLLM' ? browserRequest(request) : undefined)
  let prompt = $derived(browser?.prompt || request?.prompt || '')
  let gemini = $derived(settings.provider === 'Gemini')
  export function show(kind = '', files: Graph = [], task = '', open?: (r: Ref) => void) {
    request = undefined
    result = undefined
    error = message = ''
    shown = true
    if (w && kind && open) {
      source = open
      try {
        request = context(w.graph, files, kind, task)
      } catch (e) {
        error = String(e)
      }
    }
  }
  function resetModels() {
    models = []
    settings.model = message = error = ''
    result = undefined
  }
  function close() {
    controller?.abort()
    shown = false
  }
  async function run(discover = false) {
    error = message = ''
    busy = true
    seconds = 0
    result = undefined
    controller = new AbortController()
    const signal = controller.signal
    const timer = setInterval(() => seconds++, 1000),
      timeout = setTimeout(() => controller.abort(), 1000 * settings.seconds)
    const opts = {
      paths: browser ? Object.keys(browser.references) : undefined,
      settings: $state.snapshot(settings),
      key,
      signal,
      progress: (s: string) => (message = s),
    }
    const api = providers[settings.provider]
    try {
      if (discover) {
        models = await api.models(opts)
        signal.throwIfAborted()
        if (!models.includes(settings.model)) settings.model = models[0] || ''
        message = models.length + ' models available'
      } else if (request && w) {
        const cfg = ModelSettings.parse(opts.settings)
        const hash = await cacheKey(prompt, cfg, w.commit || w.id)
        signal.throwIfAborted()
        const cached = w.answers[hash]
        const t = performance.now()
        message = 'Waiting for ' + cfg.provider
        const reply = cached ? { text: cached } : await api.generate(opts, prompt)
        signal.throwIfAborted()
        result = validate(
          browser && !cached ? fromExcerpt(reply.text, browser.references) : reply.text,
          request.registry,
        )
        if (!result.items.length)
          throw Error('No valid source references. Retry or choose another model.')
        w.answers[hash] = JSON.stringify({ items: result.items })
        message = cached
          ? 'Cached explanation'
          : Math.round(performance.now() - t) +
            ' ms · ' +
            (reply.input ?? '–') +
            ' input / ' +
            (reply.output ?? '–') +
            ' output tokens'
        provider = cfg.provider
      }
    } catch (e) {
      result = undefined
      error = signal.aborted
        ? 'Cancelled or timed out.'
        : e instanceof SyntaxError
          ? 'Invalid model JSON. Try again.'
          : String(e)
      message = ''
    } finally {
      clearTimeout(timeout)
      clearInterval(timer)
      busy = false
    }
  }
</script>

{#if shown}
  <Dialog title={request ? 'Source explanation' : 'Model settings'} {close}>
    <fieldset disabled={busy} class="stack">
      <select
        aria-label="Provider"
        bind:value={settings.provider}
        onchange={() => {
          resetModels()
          key = ''
        }}
      >
        <option>Ollama</option><option>WebLLM</option><option>Gemini</option>
      </select>
      {#if gemini}
        <input
          type="password"
          placeholder="Gemini API key · memory only"
          aria-label="Gemini API key"
          autocomplete="off"
          oninput={resetModels}
          bind:value={key}
        />
        <p class="warn">
          {online
            ? 'Google receives the displayed request when you send it. Provider charges may apply.'
            : 'Cloud requests unavailable offline.'}
        </p>
      {:else if settings.provider === 'Ollama'}
        <input aria-label="Ollama endpoint" oninput={resetModels} bind:value={settings.endpoint} />
        <select aria-label="Thinking" bind:value={settings.thinking}>
          <option value="default">Model default thinking</option><option value="off">
            Thinking off
          </option><option value="on">Thinking on</option>
        </select>
      {:else}<p>
          Requires WebGPU and several GB of free memory. Generation can download model weights. Exact
          transfer size unavailable. Initial loading may continue after cancellation.
        </p>
        {#if memory.get(settings.model)}<small>
            Estimated VRAM {memory.get(settings.model)} MB
          </small>{/if}{/if}
      <button class="box" disabled={gemini && !online} onclick={() => run(true)}>
        Test & list models
      </button>
      <select aria-label="Available models" disabled={!models.length} bind:value={settings.model}>
        {#if !models.length}
          <option value="">List models to choose one</option>
        {/if}
        {#each models as m}<option value={m}>{m}</option>{/each}
      </select>
      <label>
        Timeout (seconds) <input type="number" min="5" max="1800" bind:value={settings.seconds} />
      </label>
      {#if request}
        <details open={gemini}>
          <summary>Exact request · {new TextEncoder().encode(prompt).length} bytes</summary>
          <pre>{prompt}</pre>
        </details>
        <button class="primary" disabled={!settings.model || (gemini && !online)} onclick={() => run()}>
          {error ? 'Retry · ' : ''}{gemini ? 'Send request to Google' : 'Generate locally'}
        </button>
      {:else}<button
          class="primary"
          onclick={() => {
            provider = settings.model ? settings.provider : 'Models'
            close()
          }}
        >
          Use settings for this session
        </button>{/if}
    </fieldset>
    <p role="status">{message} {busy ? seconds + 's' : ''}</p>
    {#if busy}<button onclick={() => controller.abort()}>Cancel request</button>{/if}
    {#if error}<p class="warn" role="alert">{error}</p>{/if}
    {#if result}<small>AI interpretation · verify against source · {result.rejected} rejected</small>
      {#each result.items as item}<button
          class="item box"
          onclick={() => {
            close()
            source(item)
          }}
        >
          {item.path} · L{item.startLine}–{item.endLine}
        </button><strong>Model claim · {item.fact}</strong>
        <p>{item.interpretation || ''}</p>{/each}{/if}
  </Dialog>
{/if}

<style>
  pre {
    max-height: 190px;
    overflow: auto;
    white-space: pre-wrap;
    font-size: 12px;
  }
  summary {
    cursor: pointer;
  }
</style>
