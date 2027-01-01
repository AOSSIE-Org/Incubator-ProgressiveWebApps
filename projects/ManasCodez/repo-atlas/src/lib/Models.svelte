<script lang="ts">
  import OllamaSetup from './OllamaSetup.svelte'
  import Dialog from './Dialog.svelte'
  import { geminiAttempts, providers, memory, type Settings } from './providers'
  let {
    online,
    provider = $bindable(),
    settings = $bindable(),
    key = $bindable(),
  }: { online: boolean; provider: string; settings: Settings; key: string } = $props()
  let models = $state<string[]>([]),
    shown = $state(false),
    message = $state(''),
    error = $state(''),
    busy = $state(false)
  let controller: AbortController
  let gemini = $derived(settings.provider === 'Gemini')
  export function show() {
    shown = true
    message = error = ''
  }
  function resetModels() {
    models = []
    settings.model = message = error = ''
  }
  function close() {
    controller?.abort()
    shown = false
  }
  async function run() {
    error = message = ''
    busy = true
    const c = (controller = new AbortController())
    const timer = setTimeout(() => c.abort(), settings.seconds * 1000)
    try {
      const list = await providers[settings.provider].models({
        settings: $state.snapshot(settings),
        key,
        signal: c.signal,
        progress: () => {},
      })
      c.signal.throwIfAborted()
      models = list
      if (!list.includes(settings.model)) settings.model = list[0] || ''
      message = list.length + ' models available'
    } catch (e) {
      error = c.signal.aborted ? 'Cancelled or timed out.' : String(e)
    } finally {
      clearTimeout(timer)
      busy = false
    }
  }
</script>

{#if shown}<Dialog title="Model settings" {close}>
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
        <label>
          Gemini request cap <input type="number" min="0" step="1" bind:value={settings.cloudLimit} />
        </label>
        <small>
          {$geminiAttempts} generation attempts since page load. Zero means no local cap. Failed requests count.
          <a
            class="accent"
            href="https://aistudio.google.com/rate-limit"
            target="_blank"
            rel="noopener noreferrer"
          >
            Check project quotas ↗
          </a>
        </small>
        <p class="warn">
          {online
            ? 'Google receives the displayed request when you send it. Provider charges may apply.'
            : 'Cloud requests unavailable offline.'}
        </p>
      {:else if settings.provider === 'Ollama'}
        <OllamaSetup />
        <input aria-label="Ollama endpoint" oninput={resetModels} bind:value={settings.endpoint} />
        <select aria-label="Thinking" bind:value={settings.thinking}>
          <option value="auto">Automatic · thinking off for Qwen 3.5</option><option value="default">
            Model default thinking
          </option><option value="off"> Thinking off </option><option value="on">Thinking on</option>
        </select>
      {:else}<p>
          Requires WebGPU and several GB of free memory. Generation can download model weights. Exact
          transfer size unavailable. Initial loading may continue after cancellation.
        </p>
        {#if memory.get(settings.model)}<small>
            Estimated VRAM {memory.get(settings.model)} MB
          </small>{/if}{/if}
      <button class="box" disabled={gemini && !online} onclick={() => run()}>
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

      {#if settings.provider !== 'WebLLM'}<label>
          Context budget (tokens) <input
            type="number"
            min="3072"
            step="1024"
            max="32768"
            bind:value={settings.budget}
          />
        </label>{/if}
      <button
        class="primary"
        disabled={!settings.model ||
          (gemini && (!Number.isInteger(settings.cloudLimit) || (settings.cloudLimit ?? -1) < 0))}
        onclick={() => {
          provider = settings.provider
          close()
        }}
      >
        Use settings for this session
      </button>
    </fieldset>
    <p role="status">{message}</p>
    {#if busy}<button onclick={() => controller.abort()}>Cancel request</button>{/if}
    {#if error}<p role="alert" class="warn">{error}</p>{/if}
  </Dialog>{/if}
