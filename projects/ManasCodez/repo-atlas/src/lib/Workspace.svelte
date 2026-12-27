<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte'
  import {
    PanelLeft,
    Search,
    FileCode,
    Bookmark,
    Route,
    Compass,
    FolderTree,
    PanelRight,
    X,
    ArrowLeft,
    ChevronRight,
    Download,
    Save,
    Plus,
    RefreshCw,
  } from '@lucide/svelte'
  import Canvas from './Map.svelte'
  import Inspector from './Inspector.svelte'
  import Source from './Source.svelte'
  import Dialog from './Dialog.svelte'
  import { impact, search, tour, type Link } from './graph'
  import type { Graph, Ref, FileNode } from './analyze'
  import type { Workspace } from './storage'
  let {
    w = $bindable(),
    home,
    save,
    status,
    light,
    tools,
    refresh,
    ai,
    download,
  }: {
    w: Workspace
    home: () => void
    save: () => void
    status: string
    light: boolean
    tools: Snippet
    refresh: () => void
    ai: (kind: string, files: Graph, task: string, open: (r: Ref) => void) => void
    download: (d: ReturnType<Canvas['diagram']>) => void
  } = $props()
  let canvas: Canvas
  let left = $state(true),
    right = $state(true),
    id = $state(''),
    files = $state.raw<Graph>([]),
    link = $state.raw<Link>(),
    source = $state.raw<Ref>(),
    panel = $state('Explorer'),
    q = $state(''),
    palette = $state(false),
    root = $state(''),
    depth = $state(3),
    mobile = $state(false)
  let graph = $derived(w.graph),
    steps = $derived(tour(graph)),
    results = $derived(search(graph, q)),
    suggestions = $derived(search(graph, w.task).slice(0, 10))
  let paths = $derived(impact(graph, root, depth))
  let marks = $derived(
    panel === 'Impact'
      ? new Map([...paths].map(([p, c]) => [p, c.length - 1]))
      : new Map(panel === 'Contribute' ? suggestions.map((s) => [s.file.path, 1]) : []),
  )
  let completion = $derived(panel === 'Tour' ? w.done : w.planDone)
  const tabs = ['Explorer', 'Bookmarks', 'Tour', 'Contribute']
  function moduleView(group: string) {
    canvas.reveal()
    choose(
      group,
      graph.filter((f) => f.group === group),
    )
  }
  function choose(p: string, list: Graph) {
    const file = list.find((f) => f.path === p)
    if (p) w.expanded = file ? [file.group, p] : [p]
    else w.expanded = []
    id = p
    files = list
    link = undefined
    right = !mobile || !!file
    if (mobile) left = false
  }
  function select(p: string) {
    const f = graph.find((f) => f.path === p)
    if (!f) return
    choose(p, [f])
    palette = false
    canvas.reveal()
  }
  function open(r: Ref) {
    source = r
  }
  function toggle(a: string[], p: string) {
    return a.includes(p) ? a.filter((x) => x !== p) : [...a, p]
  }
  function switchPanel(t: string) {
    panel = t
    left = true
    if (mobile) right = false
  }
  function explain(kind: string) {
    const candidates =
      kind === 'Contribution'
        ? suggestions.map((s) => s.file)
        : kind === 'Tour'
          ? steps
          : link
            ? graph.filter((f) => link!.refs.some((e) => e.path === f.path || e.target === f.path))
            : files.length
              ? files
              : Array.from(
                  new Set([
                    ...steps.slice(0, 2),
                    ...graph.filter((f) => f.entry === 'Route handler').slice(0, 1),
                    ...steps,
                  ]),
                )
    ai(kind, candidates, kind === 'Contribution' ? w.task : '', open)
  }
  function focusInput(input: HTMLInputElement) {
    tick().then(() => input.focus())
  }
  function keys(e: KeyboardEvent) {
    if (
      document.querySelector('dialog[open]') ||
      /INPUT|TEXTAREA|SELECT/.test((e.target as Element)?.tagName)
    )
      return
    if ((e.ctrlKey || e.metaKey) && ['k', 'f'].includes(e.key.toLowerCase())) {
      e.preventDefault()
      palette = true
      q = ''
    } else if (e.key === 'Escape') {
      right = false
      files = []
      id = ''
      link = undefined
      if (mobile) left = false
    } else if (e.key === 'f') canvas.focus()
  }
  onMount(() => {
    const [group, path] = w.expanded
    if (path && graph.some((f) => f.path === path)) select(path)
    else if (group && graph.some((f) => f.group === group)) moduleView(group)
    else w.expanded = []
    const mq = matchMedia('(max-width: 960px)')
    function resize() {
      mobile = mq.matches
      left = right = !mobile
    }
    resize()
    mq.addEventListener('change', resize)
    return () => mq.removeEventListener('change', resize)
  })
</script>

<svelte:window onkeydown={keys} />
{#snippet file(f: FileNode)}
  <button class={['item', { active: id === f.path }]} onclick={() => select(f.path)}>
    <FileCode size={15} /><span class="filename" title={f.path}>
      {#if f.label !== f.path.split('/').pop()}{f.label}<br /><small>{f.path}</small>{:else}{f.path}{/if}
    </span>{f.warning ? ' ⚠' : ''}
  </button>
{/snippet}
<div class="shell">
  <header class="row">
    <button title="Workspaces" onclick={home}>
      <img width="27" src="./logo.svg" alt="" /><b class="desktop">RepoAtlas</b>
    </button>
    <button
      title="Toggle explorer"
      onclick={() => {
        left = !left
        if (mobile) right = false
      }}
    >
      <PanelLeft size={18} />
    </button>
    <strong title={w.name} class="truncate">{w.name}</strong><small class="desktop truncate">
      {w.branch}
      {w.commit.slice(0, 7)}
    </small>
    <button
      title="Search workspace"
      class="push"
      onclick={() => {
        palette = true
        q = ''
      }}
    >
      <Search size={17} /><small class="desktop">⌘ K</small>
    </button>
    <button title="Save workspace" onclick={save}>
      <Save size={17} /><small class="desktop">{status}</small>
    </button>
    <button title="Export" onclick={() => download(canvas.diagram())}>
      <Download size={18} /><span class="desktop">Export</span>
    </button>
    <button
      title="Toggle inspector"
      onclick={() => {
        right = !right
        if (mobile) left = false
      }}
    >
      <PanelRight size={18} />
    </button>
  </header>
  <div class="body">
    {#if left}
      <aside>
        <button class="item box mb-2" onclick={home}><Plus size={16} /> New repository</button>
        {#each tabs as t, i}
          {const Icon = $derived([FolderTree, Bookmark, Route, Compass][i])}
          <button class={['item', { active: panel === t }]} onclick={() => switchPanel(t)}>
            <Icon size={16} />{t === 'Tour' ? 'Guided tour' : t}
          </button>
        {/each}
        <h3>{panel}</h3>
        {#if panel === 'Explorer'}
          <button class="item" onclick={refresh}>
            <RefreshCw size={14} />{w.repo ? 'Refresh repository' : 'Reanalyse files'}
          </button>
          {#each new Set(graph.map((f) => f.group)) as group}
            <details open={graph.length < 25}>
              <summary>{group}</summary>{#each graph.filter((f) => f.group === group) as f}{@render file(
                  f,
                )}{/each}
            </details>
          {/each}
        {:else if panel === 'Bookmarks'}
          {#each graph.filter((f) => w.bookmarks.includes(f.path)) as f}{@render file(f)}{:else}<p>
              Bookmark a file from its inspector.
            </p>{/each}
        {:else if panel === 'Impact'}
          <p>Potential impact of changes to {root}. Reachability alone cannot predict breakage.</p>
          <label>Depth {depth}<input type="range" min="1" max="10" bind:value={depth} /></label>
          {#each paths as [p, chain]}<button class="item" onclick={() => select(p)}>
              {chain.length === 2 ? 'Direct' : 'Indirect'} · {graph.find((f) => f.path === p)
                ?.category}<br />{chain.join(' → ')}
            </button>{:else}<p>No known dependents</p>{/each}
        {:else}
          {#if panel === 'Contribute'}
            <input
              class="w-full"
              placeholder="Add dark mode"
              maxlength="500"
              aria-label="Contribution goal"
              bind:value={w.task}
              oninput={() => (w.planDone = [])}
            />
            <p>Inferred starting points. Check each reference before editing.</p>
          {:else}<p>Follow the project from its documentation into code. Mark files as you go.</p>{/if}
          {#each panel === 'Tour' ? steps.map( (file) => ({ file, line: 1, score: 0 }) ) : suggestions as s, i}
            <div class="step">
              <label>
                <input
                  type="checkbox"
                  checked={completion.includes(s.file.path)}
                  onchange={() => {
                    if (panel === 'Tour') w.done = toggle(w.done, s.file.path)
                    else w.planDone = toggle(w.planDone, s.file.path)
                  }}
                />
                {i + 1}. {s.file.category}
              </label>
              {@render file(s.file)}
              <button
                class="item"
                onclick={() => open({ path: s.file.path, startLine: s.line, endLine: s.line })}
              >
                <small>
                  {s.score === 1
                    ? 'Adjacent import'
                    : s.score
                      ? 'Path, symbol or text match'
                      : s.file.category === 'Entry'
                        ? 'Trace initial imports'
                        : s.file.category === 'Tests'
                          ? 'Check expected behaviour'
                          : s.file.category === 'Docs'
                            ? 'Read project context'
                            : 'Inspect ' + s.file.group} · L{s.line}
                </small>
              </button>
            </div>
          {:else}<p>Try a filename or symbol.</p>{/each}
          <button
            onclick={() => {
              if (panel === 'Tour') w.done = []
              else w.planDone = []
            }}
          >
            Restart
          </button><button onclick={() => explain(panel === 'Tour' ? 'Tour' : 'Contribution')}>
            Ask AI
          </button>
        {/if}
        <div class="tools row">{@render tools()}</div>
      </aside>
    {/if}
    <main>
      <div class="crumb row">
        <button
          class={{ back: !!w.expanded.length || !!link }}
          onclick={() => {
            choose('', [])
            canvas.reveal()
          }}
        >
          {#if w.expanded.length || link}
            <ArrowLeft size={16} aria-hidden="true" /> Back to overview
          {:else}
            Overview
          {/if}
        </button>
        {#if w.expanded[0]}<ChevronRight size={13} /><button
            class="truncate"
            onclick={() => moduleView(w.expanded[0])}
          >
            {w.expanded[0]}
          </button>{/if}
        {#if w.expanded[1]}<ChevronRight size={13} /><span class="truncate" title={w.expanded[1]}>
            {graph.find((f) => f.path === w.expanded[1])?.label}
          </span>{/if}
      </div>
      <div class="grow min-h-0">
        <Canvas
          bind:this={canvas}
          {graph}
          selected={id}
          {choose}
          inspect={(l) => {
            files = []
            id = ''
            right = true
            left = left && !mobile
            link = l
          }}
          {marks}
          sheet={mobile && right}
          bind:positions={w.positions}
          bind:mode={w.mode}
          bind:expanded={w.expanded}
          {light}
        />
      </div>
    </main>
    {#if right}<aside class="inspector">
        <Inspector
          {w}
          {files}
          {id}
          {link}
          {open}
          {select}
          close={() => (right = false)}
          explore={() => {
            root = id
            switchPanel('Impact')
          }}
          {explain}
          {moduleView}
          bookmark={() => (w.bookmarks = toggle(w.bookmarks, id))}
        />
      </aside>{/if}
  </div>
</div>
{#if source}<Source
    range={source}
    file={graph.find((f) => f.path === source?.path)!}
    close={() => (source = undefined)}
    go={(p) => {
      source = undefined
      select(p)
    }}
  />{/if}
{#if palette}<Dialog title="Search workspace" close={() => (palette = false)}>
    <input
      placeholder="File, symbol or text"
      aria-label="Search"
      {@attach focusInput}
      bind:value={q}
      onkeydown={(e) => {
        if (e.key === 'Enter' && results[0]) select(results[0].file.path)
      }}
    />
    {#each tabs.filter((t) => t.toLowerCase().includes(q.toLowerCase())) as t}<button
        class="item"
        onclick={() => {
          palette = false
          switchPanel(t)
        }}
      >
        {t}
      </button>{/each}
    {#each (q ? results.map((r) => r.file) : graph).slice(0, 50) as f}{@render file(f)}{:else}<p>
        No matching files
      </p>{/each}
  </Dialog>{/if}

<style>
  .shell,
  main {
    display: flex;
    flex-direction: column;
    height: 100dvh;
  }
  .filename {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  header {
    padding: 8px 16px;
    border-bottom: 1px solid var(--line);
    background: var(--panel);
    flex-wrap: nowrap;
  }
  header small {
    min-width: 0;
    max-width: 14vw;
  }
  header strong {
    max-width: 25vw;
  }
  .body {
    display: flex;
    position: relative;
    flex: 1;
    min-height: 0;
  }
  main {
    height: 100%;
    min-width: 0;
    flex: 1;
  }
  .crumb {
    padding: 4px 10px;
    flex-wrap: nowrap;
    border-bottom: 1px solid var(--line);
    color: var(--muted);
    font-size: 13px;
  }
  .crumb .back {
    flex: none;
    white-space: nowrap;
    color: var(--accent);
    background: var(--panel);
    border: 1px solid var(--line);
    padding: 8px 10px;
    font-weight: 600;
  }
  aside {
    background: var(--panel);
    width: 250px;
    min-width: 210px;
    max-width: 38vw;
    resize: horizontal;
    border-right: 1px solid var(--line);
    padding: 16px;
    overflow: auto;
    font-size: 13px;
    overflow-wrap: anywhere;
  }
  .inspector {
    width: 325px;
    border-left: 1px solid var(--line);
    padding: 18px;
  }
  summary {
    cursor: pointer;
    padding: 7px;
    color: var(--muted);
  }
  .step,
  .tools {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
  @media (max-width: 960px) {
    aside {
      position: absolute;
      inset: 0 auto 0 0;
      z-index: 12;
      width: min(340px, 90vw);
      max-width: 100%;
      resize: none;
    }
    .inspector {
      inset: auto 0 0;
      width: 100%;
      max-height: 56%;
      border-top: 1px solid var(--line);
    }
    .desktop {
      display: none;
    }
    .filename {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    header {
      gap: 0;
      padding: 6px;
    }
    header button {
      padding: 9px;
    }
  }
</style>
