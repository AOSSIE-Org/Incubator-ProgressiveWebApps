<script lang="ts">
  import { getContext } from 'svelte'
  const trace = getContext<{ card: (id: string) => string }>('trace')
  import { W, H } from './layout'
  import { Handle, Position } from '@xyflow/svelte'
  import { ArrowUpRight } from '@lucide/svelte'
  import { tone } from '../../brand/colors'
  import Glyph from './Glyph.svelte'
  import type { Card } from './graph'
  let { data }: { data: { card: Card; zoom: number; mark: string } } = $props()
  const c = $derived(data.card),
    f = $derived(c.files[0]),
    module = $derived(c.category === 'Module'),
    name = $derived(module ? c.name : f?.language || c.category)
  const langs = $derived([...new Set(c.files.map((x) => x.language))])
</script>

{#each [Position.Top, Position.Bottom, Position.Left, Position.Right] as position}
  <Handle {position} type="target" id={'in-' + position} /><Handle
    {position}
    type="source"
    id={'out-' + position}
  />
{/each}
<div
  class={[
    'card',
    trace.card(c.id) || data.mark,
    c.category,
    { neighbour: c.neighbour, compact: data.zoom < 0.58 },
  ]}
  title={module ? c.name + ' · ' + langs.join(', ') : f?.path || c.name}
  style:width={W + 'px'}
  style:height={H + 'px'}
  style:--tone={tone(name)}
>
  <div class="row">
    <Glyph {name} file={!module} size={module ? 18 : 15} tile={module} /><strong class="truncate">
      {c.name}
    </strong>{#if module}<ArrowUpRight class="push muted" size={14} />{/if}
  </div>
  {#if module}
    <div class="row meta">
      <span>{c.files.length} {c.files.length === 1 ? 'file' : 'files'}</span><span class="truncate">
        {langs
          .slice(0, 2)
          .map((l) =>
            langs.length > 1
              ? ({ TypeScript: 'TS', JavaScript: 'JS', Markdown: 'MD' } as Record<string, string>)[l] ||
                l
              : l,
          )
          .join(' · ')}{langs.length > 2 ? ' +' + (langs.length - 2) : ''}
      </span>
    </div>
  {:else if f}
    {#if f.path !== c.name}<div class="path">
        {#each f.path.split('/') as part, i}{#if i}/{/if}<wbr />{part}{/each}
      </div>{/if}
    <div class="meta truncate">
      {c.neighbour
        ? 'From ' + f.group
        : (f.entry || f.language) +
          (f.entry
            ? ' · ' + f.language
            : ' · ' + f.incoming.length + ' in / ' + f.edges.length + ' out')}
    </div>
  {:else}<small>{c.category}</small>{/if}
</div>

<style>
  .card {
    border-radius: var(--corner);
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 5px;
    padding: 8px 12px;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--tone) 32%, var(--line));
    box-shadow: 0 3px 9px #0001;
    background: color-mix(in srgb, var(--tone) 4%, var(--panel));
    transition:
      background 0.16s,
      opacity 0.16s,
      border-color 0.16s;
  }
  .Module {
    gap: 9px;
    box-shadow:
      inset 3px 0 color-mix(in srgb, var(--tone) 85%, var(--panel)),
      0 3px 10px #0001;
  }
  .row {
    flex-wrap: nowrap;
  }
  .meta,
  .path {
    color: var(--muted);
    font-size: 11px;
    line-height: 1.2;
  }
  .meta span:first-child {
    flex: none;
    color: var(--ink);
  }
  .meta span + span {
    border-left: 1px solid var(--line);
    padding-left: 8px;
  }
  .path {
    font-family: ui-monospace, monospace;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .Module strong {
    white-space: normal;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    line-height: 1.2;
  }
  .compact .meta,
  .compact .path {
    display: none;
  }
  .neighbour,
  .external,
  .unresolved {
    border-style: dashed;
  }
  .dim {
    opacity: 0.45;
  }
  .card:hover,
  .near,
  .selected,
  .found,
  .incoming,
  .outgoing,
  .far {
    border-color: var(--tone);
    background: color-mix(in srgb, var(--tone) 10%, var(--panel));
  }
  .selected,
  .found {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .incoming {
    outline: 2px dashed var(--blue);
  }
  .outgoing {
    outline: 2px solid var(--accent);
  }
  .far {
    outline: 2px dotted var(--warn);
  }
</style>
