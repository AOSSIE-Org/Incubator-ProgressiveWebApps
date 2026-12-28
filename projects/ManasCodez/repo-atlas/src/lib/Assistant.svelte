<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import { UserRound, Sparkles, Settings2, X, ArrowUp, Copy, SquarePen, Network } from '@lucide/svelte'
  import { validate, browserRequest, fromExcerpt, cacheKey, type context } from './ai'
  import { scrub } from './retrieval'
  import { RateLimit } from './limits'
  import {
    BlockedContent,
    geminiAttempts,
    ModelSettings,
    contextLimits,
    providers,
    type Settings,
  } from './providers'
  import type { Graph, Ref } from './analyze'
  import type { Workspace } from './storage'
  import CodeBlock from './CodeBlock.svelte'

  let {
    w,
    online,
    apiKey,
    settings,
    configure,
    highlight,
    open,
    dismiss,
    chatting,
  }: {
    w: Workspace
    online: boolean
    apiKey: string
    settings: Settings
    configure: () => void
    highlight: (paths: string[]) => void
    open: (r: Ref) => void
    dismiss: () => void
    chatting: boolean
  } = $props()
  type Request = ReturnType<typeof context>
  type Result = ReturnType<typeof validate>
  type Turn = {
    question: string
    scope: string
    kind: string
    mode: string
    result: Result
    refs: Ref[]
    metrics: string
    prompt: string
    chains: string[][]
  }
  let history = $state.raw<Turn[]>([]),
    kind = $state('Architecture'),
    scope = $state(''),
    paths = $state.raw<string[]>([]),
    links = $state.raw<Ref[]>([])
  let retryable = $state(true)
  let question = $state(''),
    busy = $state(false),
    error = $state(''),
    message = $state(''),
    prepared = $state.raw<Request>(),
    review = $state(false),
    preparing = $state(false)
  let interest = $state('Any'),
    level = $state('Beginner'),
    flow = $state.raw<Turn>(),
    step = $state(-1),
    peek = $state(false),
    copied = $state(false)
  let partial = $state(''),
    force = false
  let worker: Worker | undefined,
    serial = 0,
    controller: AbortController | undefined,
    trigger: HTMLElement | null,
    input = $state<HTMLTextAreaElement>(),
    feed = $state<HTMLDivElement>()
  let keyboardHeight = $state(0)
  $effect(() => {
    if (!chatting || !window.visualViewport) return
    const vv = window.visualViewport
    const resize = () => (keyboardHeight = Math.round(vv.height))
    resize()
    vv.addEventListener('resize', resize)
    return () => vv.removeEventListener('resize', resize)
  })
  const hasAnswer = $derived(history.some((t) => t.scope === scope && t.kind === kind))
  const cloud = $derived(settings.provider === 'Gemini')
  const small = $derived(settings.provider === 'WebLLM')
  const browser = $derived(small && prepared ? browserRequest(prepared) : undefined)
  const prompt = $derived(browser?.prompt || prepared?.prompt || '')
  const contributing = $derived(kind === 'Contribution' || /contribut|another task/i.test(question))
  const suggestions = $derived(
    kind === 'Relationship'
      ? ['Why are these connected?', 'What data is exchanged?', 'What depends on this relationship?']
      : kind === 'File'
        ? [
            'Explain the main logic',
            'Who uses this file?',
            'What could break?',
            'Show related implementation',
          ]
        : kind === 'Module'
          ? scope === 'API routes'
            ? ['Which pages call these endpoints?', 'Trace a request', 'Where is response data used?']
            : [
                'How does this module work?',
                'Where should I start?',
                'What depends on this module?',
                'Find a contribution',
              ]
          : ['How does this work?', 'Where should I start?', 'What could break?', 'Find a contribution'],
  )
  function cancel() {
    partial = ''
    controller?.abort()
    controller = undefined
    busy = false
    message = ''
    serial++
    preparing = false
  }
  function exit() {
    flow = undefined
    step = -1
    peek = false
    highlight([])
  }
  function reset() {
    cancel()
    exit()
    force = false
    history = []
    question = error = ''
    review = false
    prepared = undefined
  }
  export function start(k: string, files: Graph, task: string, edges: Ref[]) {
    trigger = document.activeElement as HTMLElement
    cancel()
    exit()
    kind = k
    links = edges
    paths = files.map((f) => f.path)
    scope =
      k === 'Module'
        ? files[0]?.group
        : k === 'File'
          ? paths[0]
          : k === 'Relationship'
            ? paths.slice(0, 2).join(' → ')
            : w.name
    force = false
    question = task
    error = ''
    prepared = undefined
    review = false
    tick().then(() => input?.focus({ preventScroll: true }))
  }
  export function close() {
    cancel()
    exit()
    dismiss()
    tick().then(() => trigger?.focus({ preventScroll: true }))
  }
  onDestroy(() => {
    cancel()
    worker?.terminate()
  })
  $effect(() => {
    if (!chatting) {
      cancel()
      return
    }
    const requestId = ++serial
    const prior = [...history].reverse().find((t) => t.scope === scope && t.kind === kind)
    const task =
      (contributing ? 'Contribution · ' + level + ' · ' + interest + ' · ' : '') + question.trim()
    const data = {
      id: requestId,
      kind,
      paths,
      question: task,
      options: {
        links: $state.snapshot(links),
        budget: small
          ? 4096
          : Math.min(settings.budget || 8192, cloud ? contextLimits.get(settings.model) || 8192 : 32768),
        history:
          prior && question.trim()
            ? (prior.question + ' ' + prior.result.items.map((i) => i.fact).join(' ')).slice(0, 420)
            : '',
        previous: prior?.refs.map((r) => r.path),
      },
    }
    prepared = undefined
    preparing = true
    review = false
    error = ''
    const timer = setTimeout(() => {
      const first = !worker
      worker ??= new Worker(new URL('./retrieval.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => {
        if (data.id !== serial) return
        preparing = false
        if (data.error) error = data.error
        else prepared = data.request
      }
      worker.onerror = () => {
        error = 'Unable to prepare context. Reopen the assistant.'
        preparing = false
        worker?.terminate()
        worker = undefined
      }
      worker.postMessage({ ...data, graph: first ? $state.snapshot(w.graph) : undefined })
    }, 120)
    return () => clearTimeout(timer)
  })
  function trace(turn: Turn, i = -1) {
    if (i >= 0)
      tick().then(() =>
        feed
          ?.querySelectorAll('article')
          [history.filter((t) => t.scope === scope && t.kind === kind).indexOf(turn)]?.querySelectorAll(
            '.finding',
          )
          [i]?.scrollIntoView({ block: 'nearest' }),
      )
    flow = turn
    step = i
    peek = true
    const item = turn.result.items[i]
    highlight([...new Set((item ? item.sources || [item] : turn.refs).map((r) => r.path))])
  }
  function ask(q: string) {
    question = q
    input?.focus()
  }
  function retry(t: Turn) {
    force = true
    history = history.filter((x) => x !== t)
    ask(t.question)
  }
  async function generate() {
    if ((hasAnswer && !question.trim()) || (cloud && !online) || busy || !prepared || preparing) return
    if (!settings.model) {
      configure()
      return
    }
    if (cloud && !review) {
      review = true
      return
    }
    const req = prepared,
      text = prompt,
      mini = browser
    const c = (controller = new AbortController()),
      signal = c.signal
    retryable = true
    busy = true
    error = ''
    message = 'Preparing request…'
    const timeout = setTimeout(() => c.abort(), settings.seconds * 1000)
    const t = performance.now()
    try {
      const cfg = ModelSettings.parse($state.snapshot(settings))
      const hash = await cacheKey(text, cfg, w.commit || w.id)
      signal.throwIfAborted()
      const saved = force ? undefined : w.answers[hash]
      force = false
      message = 'Generating with ' + cfg.model + '…'
      const reply = saved
        ? { text: saved }
        : await providers[cfg.provider].generate(
            {
              settings: cfg,
              stream: (s) => {
                if (!signal.aborted && scrub(s) === s) partial = s
              },
              key: apiKey,
              signal,
              paths: mini ? Object.keys(mini.references) : undefined,
              progress: (s) => {
                if (!signal.aborted) message = s
              },
            },
            text,
          )
      signal.throwIfAborted()
      if (!reply.text.trim()) throw Error('Empty answer. Try a smaller context or a different model.')
      message = 'Verifying references…'
      const raw = mini && !saved ? fromExcerpt(reply.text, mini.references) : reply.text
      const result = validate(raw, req.registry)
      if (
        result.items.some((item) =>
          [item.fact, item.interpretation, item.title].some((value) => value && scrub(value) !== value),
        )
      )
        throw new BlockedContent(
          'Answer withheld because it may contain sensitive data. Review the source before trying a different question.',
        )
      if (!result.items.length)
        throw Error(
          'No supported answer survived source checks. Try a specific file or a narrower question.',
        )
      if (!result.rejected && scrub(raw) === raw) w.answers[hash] = raw
      const refs = Array.from(
        new Map(
          result.items
            .flatMap((x) => x.sources || [x])
            .map((r) => [r.path + ':' + r.startLine + ':' + r.endLine, r]),
        ).values(),
      )
      const metrics = [
        cfg.model,
        saved
          ? 'Cached answer'
          : Math.round(performance.now() - t) +
            ' ms · ' +
            (reply.input ?? '–') +
            ' input / ' +
            (reply.output ?? '–') +
            ' output tokens',
        req.registry.size + ' files · ' + refs.length + ' references · ' + result.rejected + ' rejected',
        new TextEncoder().encode(text).length + ' bytes',
        ...req.registry.keys(),
      ].join('\n')
      const turn = {
        question: question.trim(),
        kind,
        scope,
        mode: req.mode,
        result,
        refs,
        metrics,
        prompt: text,
        chains: [...req.impactPaths.values()],
      }
      history = [...history.slice(-19), turn]
      question = ''
      message = ''
      review = false
      exit()
      await tick()
      feed?.querySelector('article:last-of-type')?.scrollIntoView({ block: 'start' })
    } catch (e) {
      if (controller === c) {
        retryable = !(e instanceof BlockedContent || e instanceof RateLimit)
        if (cloud) review = false
        error = signal.aborted
          ? 'Request timed out. Adjust the timeout in settings.'
          : e instanceof SyntaxError
            ? 'Invalid model response. Retry or change models.'
            : String(e)
      }
    } finally {
      clearTimeout(timeout)
      if (controller === c) {
        partial = ''
        controller = undefined
        busy = false
        message = ''
      }
    }
  }
  async function copy(t: Turn) {
    try {
      await navigator.clipboard.writeText(
        t.result.items
          .map((x) => [x.title, x.fact, x.interpretation].filter(Boolean).join('\n'))
          .join('\n\n') +
          '\n' +
          t.refs.map((r) => r.path + ':' + r.startLine + '–' + r.endLine).join('\n'),
      )
      copied = true
      setTimeout(() => (copied = false), 1800)
    } catch {
      error = 'Clipboard unavailable. Select the answer to copy it.'
    }
  }
</script>

{#snippet prose(text: string)}
  {#each text.split('\n') as line}
    <div class={{ heading: line.startsWith('#') }}>
      {#each line
        .replace(/^#+ /, '')
        .replace(/^[-*] /, '• ')
        .split(/(`[^`]+`|\*\*.+?\*\*)/g) as part}{#if part.startsWith('`')}<code>
            {part.slice(1, -1)}
          </code>{:else if part.startsWith('**')}<strong>
            {part.slice(2, -2)}
          </strong>{:else}{part}{/if}{/each}
    </div>
  {/each}
{/snippet}
{#if chatting}
  <section
    class={{ assistant: true, peek }}
    aria-label="RepoAtlas AI"
    style:--available={keyboardHeight ? keyboardHeight + 'px' : '100dvh'}
  >
    <header>
      <div class="row">
        <Sparkles class="accent" size={18} /><strong>RepoAtlas AI</strong>
        <button class="push" title="New conversation" onclick={reset}><SquarePen size={16} /></button>
        <button title="AI settings" disabled={busy} onclick={configure}><Settings2 size={17} /></button>
        <button title="Close assistant" onclick={close}><X size={18} /></button>
      </div>
      <small class="truncate block" title={settings.model}>
        {settings.model
          ? '● ' + settings.model + ' · ' + (cloud ? 'Google Cloud' : small ? 'In browser' : 'Local')
          : '○ Choose a model in settings'}
      </small>
      <div class="scope truncate" title={scope}>{kind} · {scope}</div>
    </header>
    {#if flow}
      <div class="controls">
        <div class="row">
          <strong>
            {step < 0
              ? 'Cited files'
              : step +
                1 +
                ' / ' +
                flow.result.items.length +
                ' · ' +
                (flow.result.items[step].title || 'Evidence')}
          </strong>
          <button class="push accent" onclick={exit}>Exit flow</button>
        </div>
        <button disabled={step <= 0} onclick={() => flow && trace(flow, step - 1)}>Previous</button>
        <button
          disabled={step >= flow.result.items.length - 1}
          onclick={() => flow && trace(flow, step + 1)}
        >
          Next step
        </button>
        <button onclick={() => flow && trace(flow)}>All</button><button
          class="mobile"
          onclick={() => (peek = !peek)}
        >
          {peek ? 'Answer' : 'Map'}
        </button>
      </div>
    {/if}
    <div class="feed" bind:this={feed}>
      {#if !hasAnswer}
        <h2>
          {kind === 'Architecture'
            ? 'Understanding this repository'
            : kind === 'Contribution'
              ? 'Find my first contribution'
              : 'Explore this ' + kind.toLowerCase()}
        </h2>
        <p>
          Trace a feature, find the code behind it or plan a change. Answers link back to your imported
          source.
        </p>
        {#if !settings.model}<button class="primary" onclick={configure}>Choose a model</button>{/if}
      {/if}
      {#each history.filter((t) => t.scope === scope && t.kind === kind) as turn (turn)}
        <article>
          <div class="question">
            <div class="author"><UserRound size={14} />{turn.question ? 'You' : 'Request'}</div>
            <h2>
              {turn.question ||
                (turn.mode === 'Architecture'
                  ? 'Understanding this repository'
                  : turn.mode + ' overview')}
            </h2>
          </div>
          <div class="author"><Sparkles size={16} />RepoAtlas AI</div>
          <small>AI interpretation · Verify against source</small>
          {#each turn.result.items as item, i}
            <details
              class="finding"
              open={flow === turn && step >= 0 ? step === i : i === 0 || !!turn.question}
            >
              <summary>{item.title || (i === 0 ? 'How it works' : 'Further context')}</summary>
              {#if item.status && item.status !== 'observed'}<small class="accent">
                  {item.status}
                </small>{/if}
              {@render prose(item.fact)}
              {#if item.interpretation}{@render prose(item.interpretation)}{/if}
              {#each item.sources || [item] as r}
                <button class="citation" onclick={() => open(r)}>
                  {r.path} · L{r.startLine}–{r.endLine}
                </button>
              {/each}
              <button class="accent" onclick={() => trace(turn, i)}>Show on graph</button>
            </details>
          {/each}
          {#if turn.chains.length}<details>
              <summary>Dependent paths · {turn.chains.length}</summary>{#each turn.chains as chain}<small
                  class="block"
                >
                  {chain.length === 2 ? 'Direct' : 'Potential'} · {chain.join(' → ')}
                </small>{/each}
            </details>{/if}
          <div class="row">
            <button class="box accent" onclick={() => trace(turn)}>
              <Network size={15} />Highlight on graph
            </button><button title="Copy answer" onclick={() => copy(turn)}><Copy size={15} /></button>
          </div>
          <details>
            <summary>{turn.refs.length} source references ↗</summary>
            {#each turn.refs as r}
              <button class="citation" onclick={() => open(r)}>
                {r.path} · {r.startLine}–{r.endLine}
              </button>
              <CodeBlock
                code={w.graph
                  .find((f) => f.path === r.path)
                  ?.text.split('\n')
                  .slice(r.startLine - 1, r.endLine)
                  .join('\n') || ''}
              />
            {/each}
          </details>
          {#if turn.mode === 'Contribution'}<button
              onclick={() => ask('Explain implementation of that task')}
            >
              Explain implementation
            </button><button onclick={() => ask('Find another task')}>Find another task</button>{/if}
          <details>
            <summary>Generation details</summary>
            <pre>{turn.metrics}</pre>
            <details>
              <summary>Exact request</summary>
              <pre>{turn.prompt}</pre>
            </details>
          </details>
          {#if turn === history.at(-1) && turn.kind === kind && turn.scope === scope}<button
              disabled={busy}
              onclick={() => retry(turn)}
            >
              Retry
            </button>{/if}
        </article>
      {/each}
      {#if contributing}<div class="row">
          <select aria-label="Experience" disabled={busy} bind:value={level}>
            <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
          </select>
          <select aria-label="Interest" disabled={busy} bind:value={interest}>
            {#each ['Any', 'Frontend', 'Backend', 'Testing', 'Documentation', 'Accessibility', 'Refactoring'] as area}<option>
                {area}
              </option>{/each}
          </select>
        </div>{/if}
      {#if !busy}<details open>
          <summary>Suggested questions</summary>
          <div class="chips">
            {#each suggestions as q}<button class="box" onclick={() => ask(q)}>{q}</button>{/each}
          </div>
        </details>{/if}
    </div>
    <footer>
      {#if busy && partial}<p class="draft">Provisional · {partial}</p>{/if}
      {#if error}<div class="warn" role="alert">
          {error}{#if prepared && retryable}<button onclick={generate}>Retry</button>{/if}
        </div>{/if}
      <div role="status">
        {copied ? 'Copied' : busy ? message : preparing ? 'Finding relevant files…' : ''}
      </div>
      {#if prompt}<details open={review}>
          <summary>Exact request · {new TextEncoder().encode(prompt).length} bytes</summary>
          <pre>{prompt}</pre>
        </details>{/if}
      {#if cloud}<small>
          {online
            ? 'Google receives the displayed request. Charges may apply. ' +
              $geminiAttempts +
              (settings.cloudLimit ? ' / ' + settings.cloudLimit : '') +
              ' generation attempts since page load.'
            : 'Cloud requests unavailable offline.'}
        </small>{/if}
      <div class="compose">
        <textarea
          aria-label="Ask RepoAtlas"
          bind:this={input}
          rows="2"
          maxlength="600"
          placeholder="Ask anything about this repo…"
          bind:value={question}
          disabled={busy}
          onkeydown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
              e.preventDefault()
              if (!cloud || !review) generate()
            }
          }}></textarea>
        {#if busy}<button class="warn" onclick={cancel}>Stop</button>{:else}
          <button
            class="primary"
            aria-label={cloud
              ? review
                ? 'Send request to Google'
                : 'Review'
              : !settings.model
                ? 'Settings'
                : !question.trim() && !hasAnswer
                  ? 'Generate locally'
                  : 'Send question'}
            title="Send question"
            disabled={!prompt || (cloud && !online) || (hasAnswer && !question.trim())}
            onclick={generate}
          >
            {#if cloud}{review
                ? 'Send request to Google'
                : 'Review'}{:else if !settings.model}Settings{:else if !question.trim() && !hasAnswer}Generate
              locally{:else}<ArrowUp size={18} />{/if}
          </button>{/if}
      </div>
    </footer>
  </section>
{/if}

<style>
  .draft {
    font-size: 12px;
    max-height: 75px;
    overflow: auto;
  }
  .assistant {
    background: var(--panel);
    display: flex;
    flex-direction: column;
    width: var(--sidebar-width);
    flex: none;
    min-width: 0;
    height: 100%;
    border-left: 1px solid var(--line);
    overflow: hidden;
    overflow-wrap: anywhere;
    font-size: 13px;
    line-height: 1.6;
  }
  header,
  footer,
  .controls {
    padding: 12px 16px;
    flex: none;
    border-bottom: 1px solid var(--line);
  }
  header strong {
    font-size: 16px;
  }
  header small {
    padding-left: 26px;
  }
  .scope {
    margin-top: 10px;
    border-radius: 6px;
    padding: 5px 10px;
    background: var(--raised);
    color: var(--blue);
    font-size: 12px;
  }
  .feed {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 18px;
  }
  article {
    scroll-margin-top: 16px;
  }
  article + article {
    border-top: 1px solid var(--line);
    padding-top: 22px;
    margin-top: 22px;
  }
  .question {
    background: color-mix(in srgb, var(--blue) 10%, var(--panel));
    border: 1px solid color-mix(in srgb, var(--blue) 26%, var(--panel));
    margin: 0 0 20px auto;
    padding: 10px 14px;
    width: fit-content;
    max-width: 90%;
    border-radius: 16px 16px 3px 16px;
  }
  .author {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--accent);
    font-weight: 700;
    font-size: 13px;
  }
  .question .author {
    color: var(--blue);
    font-size: 12px;
  }
  .question h2 {
    margin: 3px 0 0;
    font-size: 14px;
    font-weight: 550;
    line-height: 1.55;
    letter-spacing: normal;
    white-space: pre-wrap;
  }
  .finding {
    line-height: 1.7;
  }
  .finding + .finding {
    margin-top: 4px;
  }
  h2 {
    font-size: 17px;
    line-height: 1.35;
    letter-spacing: -0.03em;
    margin: 6px 0 10px;
  }
  p {
    margin: 10px 0 16px;
  }
  button,
  summary {
    font-size: 12px;
    padding: 7px 8px;
  }
  summary {
    cursor: pointer;
    color: var(--muted);
    padding-left: 0;
    font-weight: 550;
  }
  .finding {
    border-bottom: 1px solid var(--line);
    padding: 5px 0;
  }
  .finding summary,
  .heading {
    font-size: 14px;
    font-weight: 650;
    color: var(--ink);
  }
  .finding[open] summary {
    color: var(--accent);
  }
  .row {
    flex-wrap: wrap;
    gap: 4px;
  }
  article .row {
    margin: 14px 0 6px;
  }
  .citation {
    display: block;
    color: var(--blue);
    text-align: left;
    padding-left: 0;
    max-width: 100%;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chips button {
    background: var(--raised);
  }
  .chips button:hover {
    border-color: var(--accent);
  }
  footer {
    border-top: 1px solid var(--line);
    max-height: 50%;
    overflow: auto;
  }
  .compose {
    display: flex;
    align-items: center;
    gap: 4px;
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 8px;
  }
  .compose:focus-within {
    border-color: var(--accent);
  }
  textarea {
    resize: none;
    flex: 1;
    min-width: 0;
    outline: none;
    padding: 4px;
    font: inherit;
  }
  pre {
    font: 11px/1.5 monospace;
    white-space: pre-wrap;
    max-height: 20dvh;
    overflow: auto;
    background: var(--bg);
    padding: 8px;
  }
  code {
    color: var(--blue);
  }
  .mobile {
    display: none;
  }
  @media (max-width: 960px) {
    .assistant {
      position: fixed;
      inset: auto 0 0;
      z-index: 20;
      width: 100% !important;
      height: var(--available);
      max-width: none;
      min-width: 0;
      resize: none;
      padding-bottom: env(safe-area-inset-bottom);
    }
    .mobile {
      display: inline-flex;
    }
    .peek {
      height: auto;
    }
    .peek header,
    .peek .feed,
    .peek footer {
      display: none;
    }
    textarea {
      font-size: 16px;
    }
  }
</style>
