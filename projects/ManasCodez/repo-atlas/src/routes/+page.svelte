<script lang="ts">
  import '../../brand/theme.css'
  import { onMount } from 'svelte'
  import { Sun, Moon, Cpu, BookOpen } from '@lucide/svelte'
  import Welcome from '../lib/Welcome.svelte'
  import WorkspaceUI from '../lib/Workspace.svelte'
  import { defaults } from '../lib/providers'
  let settings = $state({ ...defaults }),
    key = $state('')
  import Models from '../lib/Models.svelte'
  import Dialog from '../lib/Dialog.svelte'
  import { db, fresh, migrate, type Workspace } from '../lib/storage'
  import {
    local,
    limits,
    read,
    preview,
    candidates,
    exclusions,
    type Candidate,
    type Source,
  } from '../lib/import'
  import { sample } from '../lib/example'
  import { discover } from '../lib/github'
  import { download } from '../lib/exports'
  import type { analyze } from '../lib/analyze'
  let savedState = $state('')
  let w = $state<Workspace>(),
    recent = $state.raw<Workspace[]>([]),
    current = $state.raw<Workspace>(),
    models: Models
  let light = $state(false),
    online = $state(true),
    provider = $state('Models'),
    url = $state(''),
    branch = $state(''),
    modal = $state(''),
    stage = $state(''),
    notice = $state(''),
    status = $state('Save'),
    rename = $state(''),
    usage = $state(''),
    query = $state(''),
    metadata = { repo: '', branch: '', commit: '' },
    name = $state(''),
    diagram: Parameters<typeof download>[1]
  let items = $state.raw<Candidate[]>([]),
    chosen = $state<string[]>([]),
    controller: AbortController
  let filtered = $derived(items.filter((f) => f.path.toLowerCase().includes(query.toLowerCase())))
  let selection = $derived.by(() => {
    const set = new Set(chosen)
    return items.filter((i) => set.has(i.path))
  })
  let total = $derived(selection.reduce((n, f) => n + f.size, 0))
  let truncated = $state(false),
    started = 0,
    elapsed = $state(0)
  function theme() {
    document.documentElement.classList.toggle('light', light)
  }
  async function list() {
    try {
      recent = await db.spaces.orderBy('updated').reverse().toArray()
      const estimate = await navigator.storage?.estimate()
      usage = ((estimate?.usage || 0) / 1e6).toFixed(1) + ' MB used on this origin'
    } catch {
      notice = 'Storage unavailable. Export your work before leaving.'
    }
  }
  onMount(() => {
    light = localStorage.getItem('atlas-theme') === 'light'
    theme()
    online = navigator.onLine
    url = new URLSearchParams(location.search).get('repo') || ''
    list()
    if (import.meta.env.PROD && 'serviceWorker' in navigator)
      navigator.serviceWorker
        .register('./sw.js')
        .catch(() => (notice = 'Unable to install offline cache.'))
    const timer = setInterval(() => {
      if (stage) elapsed = Math.floor((performance.now() - started) / 1000)
    }, 1000)
    return () => clearInterval(timer)
  })
  function close() {
    modal = ''
    items = []
  }
  function info(s: string) {
    modal = s
  }
  function manage(x: Workspace) {
    current = x
    rename = x.name
    modal = 'Manage workspace'
  }
  async function persist(x: Workspace) {
    const snapshot = fingerprint(x)
    try {
      await db.spaces.put({ ...$state.snapshot(x), updated: Date.now() })
      await list()
      if (w?.id === x.id) {
        savedState = snapshot
        status = 'Saved'
      }
    } catch {
      status = 'Save failed'
      notice = 'Unable to save. Check browser quota and export JSON.'
    }
  }
  function restore(x: Workspace, saved = true) {
    // Earlier IndexedDB records used folder names and lacked framework metadata.
    if (saved && x.graph.some((f) => !f.label)) {
      const signal = start('Updating architecture')
      work<ReturnType<typeof analyze>>({ sources: x.sources }, signal)
        .then(({ graph }) => {
          if (signal.aborted) return
          stage = ''
          restore({ ...x, graph, expanded: [], positions: {}, answers: {} })
        })
        .catch((e) => failed(e, signal))
      return
    }
    savedState = fingerprint(x)
    w = structuredClone(x)
    status = saved ? 'Saved' : 'Save'
    close()
    if (saved)
      db.spaces
        .update(x.id, { updated: Date.now() })
        .catch(() => (notice = 'Could not update recent time'))
  }
  function fingerprint(x: Workspace) {
    return JSON.stringify([
      x.positions,
      x.bookmarks,
      x.mode,
      x.expanded,
      x.done,
      x.task,
      x.planDone,
      x.answers,
    ])
  }
  let saveLabel = $derived(w && status === 'Saved' && savedState !== fingerprint(w) ? 'Unsaved' : status)
  function home() {
    if (saveLabel !== 'Saved') {
      modal = 'Leave workspace'
      return
    }
    leave()
  }
  function leave() {
    w = undefined
    close()
    list()
  }
  function start(s: string) {
    controller?.abort()
    controller = new AbortController()
    stage = s
    started = performance.now()
    elapsed = 0
    modal = notice = ''
    return controller.signal
  }
  function failed(e: unknown, signal: AbortSignal) {
    if (signal.aborted) return
    stage = ''
    notice =
      e instanceof TypeError
        ? 'Network or file error. Check connectivity and browser permissions, or try a ZIP.'
        : String(e).slice(0, 260)
  }
  function work<T>(data: unknown, signal: AbortSignal) {
    return new Promise<T>((resolve, reject) => {
      const worker = new Worker(new URL('../lib/parser.worker.ts', import.meta.url), { type: 'module' })
      signal.addEventListener(
        'abort',
        () => {
          worker.terminate()
          reject(Error('Cancelled'))
        },
        { once: true },
      )
      worker.onerror = () => {
        worker.terminate()
        reject(Error('Parser worker failed. Try fewer files.'))
      }
      worker.onmessage = ({ data }) => {
        if (data.stage) {
          stage = data.stage
          return
        }
        worker.terminate()
        if (data.error) reject(Error(data.error))
        else resolve(data.value)
      }
      worker.postMessage(data)
    })
  }
  async function build(files: Source[], signal: AbortSignal, portable?: ReturnType<typeof migrate>) {
    stage = 'Parsing code'
    const r = await work<ReturnType<typeof analyze>>({ sources: files }, signal)
    signal.throwIfAborted()
    stage = 'Preparing workspace'
    const x = { ...fresh(name, files, r.graph), ...metadata, ...portable }
    performance.measure('Parse files', { start: 0, duration: r.parseMs })
    performance.measure('Build graph', { start: 0, duration: r.graphMs })
    performance.mark('Map requested', { startTime: started })
    performance.measure('Repository import', { start: started })
    restore(x, false)
    items = []
    stage = ''
  }
  function reset() {
    metadata = { repo: '', branch: '', commit: '' }
    truncated = false
    query = ''
  }
  function show(c: Candidate[]) {
    items = preview(c)
    chosen = items.slice(0, Math.min(100, limits.files)).map((f) => f.path)
    stage = ''
    modal = 'Select files'
  }
  async function github() {
    const signal = start('Reading repository')
    reset()
    try {
      const result = await discover(url, branch, signal)
      signal.throwIfAborted()
      metadata = { repo: result.repo, branch: result.branch, commit: result.commit }
      name = result.repo
      truncated = result.truncated
      show(result.items)
    } catch (e) {
      failed(e, signal)
    }
  }
  async function pick(kind: string, files: FileList) {
    const signal = start('Discovering source files')
    reset()
    try {
      const f = files[0]
      name = f.webkitRelativePath?.split('/')[0] || f.name.replace(/\.zip$/i, '')
      if (kind === 'folder') {
        show(local(files))
        return
      }
      if (f.size > limits.zip) throw Error('Upload limit is 30 MB.')
      const bytes = new Uint8Array(await f.arrayBuffer())
      signal.throwIfAborted()
      if (kind === 'json') {
        const obj = migrate(JSON.parse(new TextDecoder().decode(bytes)))
        name = obj.name
        await build(obj.sources, signal, obj)
      } else show(candidates(await work<Record<string, Uint8Array>>({ zip: bytes }, signal)))
    } catch (e) {
      failed(e, signal)
    }
  }
  async function run(example = false) {
    const signal = start('Reading repository')
    try {
      if (example) {
        reset()
        name = 'Pocket Notes'
        await build(sample, signal)
        return
      }
      const { sources, errors } = await read(selection, signal, (n) => {
        if (!signal.aborted) stage = 'Reading files · ' + n + ' / ' + selection.length
      })
      await build(sources, signal)
      if (errors.length)
        notice =
          'Skipped ' + errors.length + ' unavailable or binary files · ' + errors.slice(0, 3).join(', ')
    } catch (e) {
      failed(e, signal)
    }
  }
  function refresh() {
    if (!w) return
    if (saveLabel !== 'Saved' && !confirm('Reanalysis opens a new workspace. Discard unsaved changes?'))
      return
    reset()
    if (w.repo) {
      url = 'https://github.com/' + w.repo
      branch = w.branch
      github()
    } else {
      name = w.name
      show(
        candidates(Object.fromEntries(w.sources.map((f) => [f.path, new TextEncoder().encode(f.text)]))),
      )
    }
  }
  async function share(repo = false) {
    const link = new URL('.', location.href)
    if (repo && w?.repo) link.searchParams.set('repo', 'https://github.com/' + w.repo)
    try {
      if (navigator.share) await navigator.share({ title: 'RepoAtlas', url: link.href })
      else {
        await navigator.clipboard.writeText(link.href)
        notice = 'Link copied'
      }
    } catch {
      notice = link.href
    }
  }
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />
<svelte:head>
  <title>{w ? w.name + ' · RepoAtlas' : 'RepoAtlas · Explore repository architecture'}</title>
</svelte:head>
{#snippet tools()}
  <button title="Model settings" onclick={() => models.show()}><Cpu size={17} />{provider}</button>
  <button
    title="Switch theme"
    onclick={() => {
      light = !light
      theme()
      localStorage.setItem('atlas-theme', light ? 'light' : 'dark')
    }}
  >
    {#if light}<Moon size={18} />{:else}<Sun size={18} />{/if}
  </button>
  {#if w}<button title="Guide" onclick={() => info('Help')}><BookOpen size={16} /></button>{/if}
{/snippet}
<Models bind:this={models} bind:settings bind:key {online} bind:provider />
{#if !online}<div class="offline">Offline · local files available</div>{/if}
{#if w}
  {#key w.id}
    <WorkspaceUI
      bind:w
      {tools}
      {light}
      {home}
      save={() => info('Save workspace')}
      status={saveLabel}
      {refresh}
      {settings}
      {online}
      apiKey={key}
      configure={() => models.show()}
      download={(d) => {
        diagram = d
        modal = 'Export'
      }}
    />
  {/key}
{:else}
  <Welcome
    bind:url
    bind:branch
    {online}
    {tools}
    {info}
    {github}
    {pick}
    example={() => run(true)}
    {recent}
    {restore}
    {manage}
    share={() => share()}
  />
{/if}
{#if notice}<button class="notice box" aria-live="polite" onclick={() => (notice = '')}>
    {notice} ×
  </button>{/if}
{#if stage}
  <Dialog
    title={stage}
    close={() => {
      controller.abort()
      stage = ''
    }}
  >
    <p>{elapsed}s elapsed</p>
    <button
      onclick={() => {
        controller.abort()
        stage = ''
      }}
    >
      Cancel
    </button>
  </Dialog>
{:else if modal}
  <Dialog title={modal} {close}>
    {#if modal === 'Select files'}
      <p>
        {name} · {items.length} eligible · {selection.length} selected · {(total / 1e6).toFixed(2)} MB
      </p>
      {#if w}<p class="warn">This opens a new workspace. Save your current changes first.</p>{/if}
      {#if truncated}<p class="warn">
          GitHub truncated this tree. Use a ZIP to inspect missing paths.
        </p>{/if}
      <details><summary>Limits and exclusions</summary><small>{exclusions}</small></details>
      <input placeholder="Filter paths" aria-label="Filter paths" bind:value={query} />
      <div class="row">
        <button onclick={() => (chosen = filtered.slice(0, 500).map((f) => f.path))}>
          Select matches (up to 500)
        </button><button onclick={() => (chosen = [])}>Clear</button>
      </div>
      <div class="files">
        {#each filtered.slice(0, 1000) as f}<label>
            <input type="checkbox" bind:group={chosen} value={f.path} />
            {f.path}
          </label>{/each}
      </div>
      <small>
        First 100 preselected. Select up to 500 files and 12 MB. {filtered.length > 1000
          ? 'Filter to see beyond 1,000 results.'
          : ''}
      </small>
      <button
        class="primary"
        disabled={!selection.length || selection.length > 500 || total > limits.total}
        onclick={() => run()}
      >
        Analyse selection
      </button>
    {:else if modal === 'Leave workspace'}
      <p>Leaving discards changes since the last save.</p>
      <button class="primary" onclick={() => info('Save workspace')}>Save workspace</button><button
        onclick={leave}
      >
        Leave without saving
      </button>
    {:else if modal === 'Save workspace' && w}
      <p>
        Store source, map, bookmarks, progress and AI results in this browser until deleted. Save again
        after editing.
      </p>
      <small>{usage}</small>
      <button
        class="primary"
        onclick={() => {
          persist(w!)
          close()
        }}
      >
        Save locally
      </button>
    {:else if modal === 'Manage workspace' && current}
      <input aria-label="Workspace name" maxlength="150" bind:value={rename} />
      <button
        disabled={!rename.trim()}
        onclick={() => {
          persist({ ...current!, name: rename.trim() })
          close()
        }}
      >
        Rename
      </button>
      <button
        onclick={() => {
          persist({
            ...current!,
            name: (current!.name + ' copy').slice(0, 150),
            id: crypto.randomUUID(),
          })
          close()
        }}
      >
        Duplicate
      </button>
      <button
        class="warn"
        onclick={async () => {
          if (confirm('Delete this saved workspace?')) {
            await db.spaces.delete(current!.id)
            close()
            list()
          }
        }}
      >
        Delete
      </button>
      <button
        onclick={async () => {
          if (confirm('Delete all RepoAtlas workspaces and theme preference?')) {
            await db.spaces.clear()
            localStorage.removeItem('atlas-theme')
            close()
            list()
          }
        }}
      >
        Clear local workspaces
      </button><small>{usage}</small>
    {:else if modal === 'Export' && w}
      <p>
        JSON includes all imported source and local progress. Check for sensitive content. Diagrams show
        the current view.
      </p>
      <div class="row">
        {#each ['json', 'svg', 'png', 'mmd', 'md'] as ext}<button
            class="box"
            onclick={async () => {
              try {
                await download(w!, diagram, ext)
                close()
              } catch (e) {
                close()
                notice = String(e)
              }
            }}
          >
            {ext === 'mmd' ? 'Mermaid' : ext === 'md' ? 'Markdown' : ext.toUpperCase()}
          </button>{/each}
      </div>
      <p>Share a link only. Your local workspace stays private.</p>
      <button
        onclick={() => {
          close()
          share()
        }}
      >
        Share application
      </button>{#if w.repo}<button
          onclick={() => {
            close()
            share(true)
          }}
        >
          Share public repository link
        </button>{/if}
    {:else}
      <p>
        Open Pocket Notes or import a repository. Click a node for its files or an arrow for the import
        statement. A → B means A depends on B.
      </p>
      <p>
        Use Ctrl or ⌘ + K to search, F to focus and Escape to dismiss. Pinch to zoom or use the map
        controls. The Explorer lists files for keyboard navigation.
      </p>
      <p>
        Save explicitly after changes. Install from your browser after the first online visit. Models are
        optional.
      </p>
    {/if}
  </Dialog>
{/if}

<style>
  .files {
    max-height: 32vh;
    overflow: auto;
  }
  .files label {
    display: block;
    padding: 6px;
    font: 13px monospace;
  }
  .notice,
  .offline {
    position: fixed;
    z-index: 99;
    bottom: 10px;
    left: 50%;
    transform: translateX(-50%);
    background: var(--raised);
    max-width: 90vw;
    padding: 10px;
    overflow-wrap: anywhere;
  }
  .offline {
    font-size: 12px;
    pointer-events: none;
    padding: 5px;
    bottom: 0;
  }
</style>
