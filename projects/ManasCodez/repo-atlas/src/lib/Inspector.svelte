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
</script>

{#snippet edge(e: Edge, from = false)}
  <div class="row edge">
    <button class="item" onclick={() => open(e)}>
      {from ? e.path : e.target || e.spec || 'Expression'}<small>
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
<div class="row">
  <strong>
    {link ? 'Relationship' : moduleSelected ? 'Module' : f ? 'File details' : 'Architecture'}
  </strong><button title="Close inspector" class="push" onclick={close}><X size={18} /></button>
</div>
{#if link}
  <h2>{link.source} → {link.target}</h2>
  <p>{link.refs.length} source references</p>
  {#each link.refs as e}<h3>{e.path}</h3>
    {@render edge(e)}
    <p>{e.kind === 'convention' ? 'Framework convention' : 'Parser'} · {e.evidence || e.spec}</p>
    {#if e.kind !== 'convention'}<pre>{excerpt(e)}</pre>{/if}{/each}
{:else if f}
  <h2>{moduleSelected ? id : f.label}</h2>
  {#if !moduleSelected}<p>{id}</p>{/if}
  {#if moduleSelected}
    <h3>Module files</h3>
    <p>{files.length} files · dashed cards show up to 12 adjacent files from other modules.</p>
    {#each files as x}<button class="item" onclick={() => select(x.path)}>
        <span>{x.label}<br /><small>{x.path}</small></span>
      </button>{/each}
  {:else}
    <div class="row my-3">
      <button class="primary" onclick={() => open({ path: id, startLine: 1, endLine: 1 })}>
        Open source
      </button>
      <button title="Bookmark" class={{ active: w.bookmarks.includes(id) }} onclick={bookmark}>
        <Bookmark size={17} />
      </button>
      <button
        title="Copy path"
        onclick={async () => {
          try {
            await navigator.clipboard.writeText(id)
            copied = 'Copied'
          } catch {
            copied = 'Copy unavailable'
          }
        }}
      >
        <Copy size={17} />
      </button>{copied}
    </div>
    {#if f.entry}<p class="accent">{f.entry} {f.route || ''}</p>{/if}
    <p>{f.language} · {f.category} · {f.text.split('\n').length} lines</p>
    {#if f.warning}<p class="warn">{f.warning}</p>{/if}
    <pre>{f.text.split('\n').slice(0, 5).join('\n').slice(0, 450)}</pre>
    <button class="box" onclick={explore}>Explore impact</button>
    <h3>Symbols · {f.symbols.length}</h3>
    {#each f.symbols.slice(0, 150) as s}<button class="item" onclick={() => open(s)}>
        {s.name}<small class="push">{s.exported ? 'export ' : ''}{s.kind} · L{s.startLine}</small>
      </button>{/each}
  {/if}
  <h3>Dependencies · {outgoing.length}</h3>
  {#each outgoing as e}{@render edge(e)}{/each}
  <h3>Dependents · {incoming.length}</h3>
  {#each incoming as e}{@render edge(e, true)}{/each}
{:else}
  <h2 title={w.name}>{w.name}</h2>
  <p>{w.graph.length} files · {summary.resolved.length} resolved links</p>
  <h3>Frameworks</h3>
  <p>{summary.frameworks.join(' · ') || 'None detected'}</p>
  <h3>Languages</h3>
  <p>{summary.languages.join(' · ')}</p>
  <h3>Modules</h3>
  {#each new Set(w.graph.map((f) => f.group)) as group}
    <button class="item" onclick={() => moduleView(group)}>
      {group}<small class="push">{w.graph.filter((f) => f.group === group).length}</small>
    </button>
  {/each}
  <p>
    A → B means A depends on B. Numbers count references. Long dashes show HTTP calls, short dashes show
    layout conventions.
    {#if summary.languages.includes('HTML')}Page links show navigation and are excluded from dependency
      cycles and impact.{/if}
  </p>
  {#each [{ name: 'Entry points', list: summary.entries }, { name: 'API endpoints', list: summary.endpoints }] as section}
    <details>
      <summary>{section.name} · {section.list.length}</summary>
      {#each section.list as x}<button class="item" onclick={() => select(x.path)}>
          {x.label} <small>{x.entry}</small>
        </button>{/each}
    </details>{/each}
  {#each [{ name: 'Resolved', list: summary.resolved }, { name: 'Unresolved', list: summary.unresolved }, { name: 'External', list: summary.external }] as section}
    <details>
      <summary>{section.name} · {section.list.length}</summary>
      {#each section.list.slice(0, 100) as item}
        <small>{item.path}</small>{@render edge(item)}
      {/each}
      {#if section.list.length > 100}<small>First 100 shown. Open individual files for more.</small>{/if}
    </details>{/each}
  <details>
    <summary>Circular dependencies · {summary.cycles.length}</summary>
    {#each summary.cycles as cycle, i}<h3>Cycle group {i + 1}</h3>
      {#each cycle as x}<button class="item" onclick={() => select(x.path)}>
          {x.path}
        </button>{/each}{/each}
  </details>
{/if}
<button
  class="box item mt-5"
  onclick={() =>
    explain(link ? 'Relationship' : moduleSelected ? 'Module' : f ? 'File' : 'Architecture')}
>
  Explain with AI
</button>

<style>
  pre {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font: 12px/1.7 monospace;
    background: var(--bg);
    padding: 12px;
    border-radius: 8px;
    margin: 12px 0;
  }
  .edge {
    flex-wrap: nowrap;
    gap: 0;
  }
  .edge .item {
    display: grid;
    font-size: 13px;
    gap: 3px;
  }
  summary {
    cursor: pointer;
    padding: 10px 0;
    border-bottom: 1px solid var(--line);
  }
  h2 {
    overflow-wrap: anywhere;
    word-break: normal;
    line-height: 1.35;
    margin: 14px 0 5px;
  }
</style>
