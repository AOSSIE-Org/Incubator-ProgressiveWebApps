<script lang="ts">
  import { overview } from './frameworks'
  import { Bookmark, Copy, X, ArrowUpRight } from '@lucide/svelte'
  import type { Graph, Ref, Edge } from './analyze'
  import type { Link } from './graph'
  import type { Workspace } from './storage'
  let {
    w,
    files,
    id,
    link,
    open,
    select,
    close,
    explore,
    explain,
    moduleView,
    bookmark,
  }: {
    w: Workspace
    files: Graph
    id: string
    link: Link | undefined
    open: (r: Ref) => void
    select: (p: string) => void
    close: () => void
    explore: () => void
    explain: (kind: string) => void
    moduleView: (group: string) => void
    bookmark: () => void
  } = $props()
  let f = $derived(files[0]),
    copied = $state('')
  let moduleSelected = $derived(!!f && f.path !== id)
  let summary = $derived(overview(w.graph))
  let paths = $derived(new Set(files.map((x) => x.path)))
  let incoming = $derived(
    files.flatMap((x) => x.incoming).filter((e) => !moduleSelected || !paths.has(e.path)),
  )
  let outgoing = $derived(
    files.flatMap((x) => x.edges).filter((e) => !moduleSelected || !paths.has(e.target || '')),
  )
  function excerpt(e: Edge) {
    const text = w.graph.find((f) => f.path === e.path)?.text || ''
    return (
      e.startOffset !== undefined
        ? text.slice(e.startOffset, e.endOffset)
        : text
            .split('\n')
            .slice(e.startLine - 1, e.endLine)
            .join('\n')
    ).slice(0, 500)
  }

  import { onMount } from 'svelte'
  let head: HTMLDivElement
  onMount(() => {
    head.parentElement?.scrollTo(0, 0)
  })
  import Glyph from './Glyph.svelte'
  import Batch from './Batch.svelte'
  import Languages from './Languages.svelte'
  import CodeBlock from './CodeBlock.svelte'
  import { Sparkles, ChevronRight, Network, FileCode } from '@lucide/svelte'
  let tab = $state('Overview'),
    query = $state(''),
    kind = $state(''),
    sort = $state('Size'),
    status = $state('Resolved')
  const context = $derived(
    link ? 'Relationship' : moduleSelected ? 'Module' : f ? 'File' : 'Architecture',
  )
  const groups = $derived.by(() => {
    const counts = new Map<string, number>()
    for (const x of w.graph) counts.set(x.group, (counts.get(x.group) || 0) + 1)
    return [...counts].sort(([a, i], [b, j]) => (sort === 'Size' ? j - i : 0) || a.localeCompare(b))
  })
  const internal = $derived(files.flatMap((x) => x.edges).filter((e) => e.target && paths.has(e.target)))
  const matches = (s: string) => s.toLowerCase().includes(query.trim().toLowerCase())
  const sets = $derived([
    { name: 'Resolved', items: summary.resolved },
    { name: 'Unresolved', items: summary.unresolved },
    { name: 'External', items: summary.external },
  ])
  const current = $derived(sets.find((x) => x.name === status)?.items || [])
  const filtered = $derived(
    current.filter(
      (e) => (!kind || e.kind === kind) && matches([e.path, e.spec, e.target, e.kind].join(' ')),
    ),
  )
  function change(t: string, s = 'Resolved') {
    tab = t
    status = s
    query = kind = ''
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      copied = 'Copied'
    } catch {
      copied = 'Copy unavailable'
    }
  }
</script>

{#snippet evidence(e: Edge)}
  <small>
    {e.status} · {e.kind === 'convention' ? 'Framework convention' : 'Parser'} · {e.evidence || e.spec}
  </small>
  {#if e.kind !== 'convention'}<CodeBlock code={excerpt(e)} />{/if}
  <button class="accent" onclick={() => open(e)}>Jump to source <ArrowUpRight size={14} /></button>
{/snippet}
{#snippet edge(e: Edge, from = false)}
  <div class="row edge">
    <button class="item" onclick={() => open(e)}>
      <span>{from ? e.path : e.target || e.spec || 'Expression'}</span><small>
        {e.kind} · {e.kind === 'convention'
          ? 'path evidence'
          : 'L' + e.startLine + (e.endLine > e.startLine ? '–' + e.endLine : '')}
        {e.status === 'internal' ? '' : e.status}
      </small>
    </button>
    {#if from || e.target}<button title="Locate file" onclick={() => select(from ? e.path : e.target!)}>
        <ArrowUpRight size={16} />
      </button>{/if}
  </div>
{/snippet}
{#snippet cycles()}
  <details>
    <summary>Circular dependencies · {summary.cycles.length}</summary>
    {#each summary.cycles as cycle, i}<h3>Group {i + 1}</h3>
      <Batch items={cycle}>
        {#snippet children(x)}<button class="item" onclick={() => select(x.path)}>
            {x.path}
          </button>{/snippet}
      </Batch>{/each}
  </details>
{/snippet}
<div class="fixedHead" bind:this={head}>
  <div class="row">
    <strong>{context === 'File' ? 'File details' : context}</strong><button
      title="Close inspector"
      class="push"
      onclick={close}
    >
      <X size={17} />
    </button>
  </div>
  <button class="primary ai" onclick={() => explain(context)}>
    <Sparkles size={16} /> Explain with AI
  </button>
</div>
<section>
  {#if link}
    <h2>{link.source} → {link.target}</h2>
    <p>{link.refs.length} source {link.refs.length === 1 ? 'reference' : 'references'}</p>
    <Batch items={link.refs}>
      {#snippet children(e)}<article>
          <b>{e.path}</b>{@render edge(e)}{@render evidence(e)}
        </article>{/snippet}
    </Batch>
  {:else if f}
    <h2 class="row">
      <Glyph name={moduleSelected ? id : f.language} file={!moduleSelected} />{moduleSelected
        ? id
        : f.label}
    </h2>
    {#if moduleSelected}
      <p>
        {files.length}
        {files.length === 1 ? 'file' : 'files'} · {internal.length} internal references
      </p>
      <Languages {files} />
      <h3>Module files</h3>
      <input
        type="search"
        aria-label="Search module files"
        placeholder="Find a file…"
        bind:value={query}
      />
      {#key query}<Batch items={files.filter((x) => matches(x.path + ' ' + x.label))}>
          {#snippet children(x)}
            <button class="item" onclick={() => select(x.path)}>
              <Glyph name={x.language} file /><span>
                {x.label}{#if x.path !== x.label}<br /><small>{x.path}</small>{/if}
              </span>
            </button>
          {/snippet}
        </Batch>{/key}
    {:else}
      {#if f.label !== f.path}<p class="path">{f.path}</p>{/if}
      <div class="row actions">
        <button class="box" onclick={() => open({ path: id, startLine: 1, endLine: 1 })}>
          <FileCode size={15} />Open source
        </button>
        <button
          title="Bookmark"
          aria-pressed={w.bookmarks.includes(id)}
          class={{ active: w.bookmarks.includes(id) }}
          onclick={bookmark}
        >
          <Bookmark size={16} />
        </button>
        <button title="Copy path" onclick={() => copy(id)}><Copy size={16} /></button>
      </div>
      <p>
        {f.language} · {f.text.split('\n').length}
        {f.text.includes('\n') ? 'lines' : 'line'} · {f.group}
      </p>
      {#if f.entry}<p class="accent">{f.entry} {f.route || ''}</p>{/if}
      {#if f.warning}<p class="warn">{f.warning}</p>{/if}
      <button class="box actions" onclick={explore}><Network size={16} /> Explore impact</button>
      <details>
        <summary>Symbols · {f.symbols.length}</summary><Batch items={f.symbols}>
          {#snippet children(s)}<button class="item" onclick={() => open(s)}>
              {s.name}<small class="push">{s.exported ? 'export ' : ''}{s.kind} · L{s.startLine}</small>
            </button>{/snippet}
        </Batch>
      </details>
    {/if}
    {#each [...(moduleSelected ? [{ name: 'Internal', list: internal }] : []), { name: 'Dependencies', list: outgoing }, { name: 'Dependents', list: incoming }] as group}
      <details open={!moduleSelected && group.name === 'Dependencies' && group.list.length > 0}>
        <summary>{group.name} · {group.list.length}</summary>
        <Batch items={group.list}>
          {#snippet children(e)}{#if moduleSelected}<small>
                {group.name === 'Dependents' ? e.target : e.path}
              </small>{/if}{@render edge(e, group.name === 'Dependents')}{/snippet}
        </Batch>
      </details>
    {/each}
  {:else}
    <div class="row repo">
      <h2 title={w.name}>
        {#if w.name.includes('/')}<small>{w.name.split('/')[0]} /</small>{w.name.slice(
            w.name.indexOf('/') + 1,
          )}{:else}{w.name}{/if}
      </h2>
      <button title="Copy repository name" onclick={() => copy(w.name)}><Copy size={15} /></button>
    </div>
    <div class="stats">
      {#each [[w.graph.length, 'Files'], [summary.resolved.length, 'Links'], [groups.length, 'Modules']] as pair}<div>
          <strong>{pair[0]}</strong><small>{pair[1]}</small>
        </div>{/each}
    </div>
    <nav aria-label="Architecture sections">
      {#each ['Overview', 'Modules', 'Dependencies'] as t}<button
          aria-pressed={tab === t}
          onclick={() => change(t)}
        >
          {t}
        </button>{/each}
    </nav>
    {#if tab === 'Overview'}
      <h3>Frameworks</h3>
      <div class="row">
        {#each summary.frameworks as framework}<span class="chip">{framework}</span>{:else}<small>
            None detected
          </small>{/each}
      </div>
      <Languages files={w.graph} />
      <div class="divide"></div>
      {#each [{ name: 'Entry points', list: summary.entries }, { name: 'API endpoints', list: summary.endpoints }] as group}
        <details>
          <summary>{group.name} · {group.list.length}</summary><Batch items={group.list}>
            {#snippet children(x)}<button title={x.path} class="item" onclick={() => select(x.path)}>
                {x.label}<small class="push">{x.entry}</small>
              </button>{/snippet}
          </Batch>
        </details>
      {/each}
      {@render cycles()}
      <button class="item" onclick={() => change('Dependencies', 'Unresolved')}>
        Unresolved · {summary.unresolved.length}<ChevronRight size={14} class="push" />
      </button>
    {:else if tab === 'Modules'}
      <div class="row search">
        <input
          type="search"
          aria-label="Search modules"
          placeholder="Find a module…"
          bind:value={query}
        /><select aria-label="Sort modules" bind:value={sort}>
          <option>Size</option><option>Name</option>
        </select>
      </div>
      {#each groups.filter(([name]) => matches(name)) as [name, n]}<button
          class="item"
          onclick={() => moduleView(name)}
        >
          <Glyph {name} />{name}<small class="push">{n}</small><ChevronRight size={14} />
        </button>{:else}<p>No matching modules</p>{/each}
    {:else}
      <input
        type="search"
        aria-label="Search dependencies"
        placeholder="Search dependencies…"
        bind:value={query}
      />
      <div class="row search">
        <select aria-label="Resolution" bind:value={status} onchange={() => (kind = '')}>
          {#each sets as s}<option value={s.name}>{s.name} ({s.items.length})</option>{/each}
        </select>
        <select aria-label="Relationship type" bind:value={kind}>
          <option value="">All types</option>{#each new Set(current.map((e) => e.kind)) as type}<option>
              {type}
            </option>{/each}
        </select>
      </div>
      {@render cycles()}
      {#key [status, kind, query].join('|')}<Batch items={filtered}>
          {#snippet children(e)}<article>
              <small>{e.path}</small>{@render edge(e)}
              <details><summary>Source evidence</summary>{@render evidence(e)}</details>
            </article>{/snippet}
        </Batch>{/key}
    {/if}
  {/if}
  {#if copied}<small role="status">{copied}</small>{/if}
</section>

<style>
  .fixedHead {
    position: sticky;
    top: 0;
    background: var(--panel);
    z-index: 3;
    border-bottom: 1px solid var(--line);
    padding: 8px 16px 14px;
  }
  .fixedHead strong {
    font-size: 14px;
  }
  .ai {
    width: 100%;
    margin-top: 6px;
  }
  section {
    padding: 14px 16px 28px;
    overflow-wrap: anywhere;
  }
  .repo {
    flex-wrap: nowrap;
  }
  .repo h2 {
    flex: 1;
    min-width: 0;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .repo small {
    display: block;
    font-weight: 450;
  }
  h2 {
    font-size: 16px;
    margin: 0 0 6px;
    letter-spacing: -0.025em;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    margin: 10px 0;
    background: var(--bg);
    border: 1px solid var(--line);
    padding: 11px 0;
    border-radius: 10px;
    text-align: center;
  }
  .stats div + div {
    border-left: 1px solid var(--line);
  }
  .stats strong {
    font-size: 18px;
    display: block;
    font-variant-numeric: tabular-nums;
  }
  nav {
    display: flex;
    overflow: auto;
    border-bottom: 1px solid var(--line);
    margin-bottom: 16px;
  }
  nav button {
    flex: 1;
    min-width: max-content;
    color: var(--muted);
    border-radius: 0;
    border-bottom: 2px solid transparent;
    padding: 10px 6px;
    font-size: 12px;
  }
  nav button[aria-pressed='true'] {
    color: var(--accent);
    border-color: var(--accent);
  }
  .chip {
    background: var(--raised);
    padding: 4px 8px;
    border-radius: 6px;
    font-size: 12px;
  }
  summary {
    padding: 12px 2px;
    cursor: pointer;
  }
  details {
    border-bottom: 1px solid var(--line);
  }
  summary::marker {
    color: var(--muted);
  }
  .divide {
    margin-top: 18px;
    border-top: 1px solid var(--line);
  }
  .item {
    padding: 9px 3px;
  }
  .edge {
    flex-wrap: nowrap;
    gap: 0;
  }
  .edge .item {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
  .path {
    font: 12px/1.6 monospace;
  }
  .actions {
    margin: 12px 0;
  }
  .search {
    flex-wrap: nowrap;
    margin: 10px 0;
  }
  .search > * {
    flex: 1 1 auto;
  }
  input {
    width: 100%;
    background: var(--bg);
  }
  select {
    font-size: 12px;
    padding: 8px 4px;
  }
  article {
    padding: 12px 0;
    border-bottom: 1px solid var(--line);
  }
  article small {
    display: block;
    margin-bottom: 6px;
  }
</style>
