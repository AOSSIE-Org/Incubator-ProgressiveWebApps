<script lang="ts">
  import { W, H } from './layout'
  import { Handle, Position } from '@xyflow/svelte'
  import {
    Folder,
    FileCode,
    Box,
    Play,
    Braces,
    PanelsTopLeft,
    Database,
    FlaskConical,
  } from '@lucide/svelte'
  import type { Card } from './graph'
  let { data }: { data: { card: Card; zoom: number; mark: string } } = $props()
  import { colors } from '../../brand/colors'
  const icons: Record<string, typeof Folder> = {
    Entry: Play,
    Module: Folder,
    UI: PanelsTopLeft,
    State: Database,
    Tests: FlaskConical,
    Config: Braces,
    external: Box,
  }
  let c = $derived(data.card),
    f = $derived(c.files[0]),
    Icon = $derived(icons[c.category] || FileCode)
</script>

{#each [Position.Top, Position.Bottom, Position.Left, Position.Right] as position}
  <Handle {position} type="target" id={'in-' + position} />
  <Handle {position} type="source" id={'out-' + position} />
{/each}
<div
  title={c.category === 'Module' ? c.files.map((f) => f.path).join('\n') : f?.path || c.name}
  class={'card ' + data.mark + (c.neighbour ? ' neighbour' : '')}
  style:width={W + 'px'}
  style:height={H + 'px'}
  style:--tone={colors[c.category] || '#abbacb'}
>
  <div class="row"><Icon size={17} /><strong class="truncate">{c.name}</strong></div>
  {#if f && c.category !== 'Module'}<div class="detail path">
      {#each f.path.split('/') as part, i}{#if i}/{/if}<wbr />{part}{/each}
    </div>{/if}
  {#if data.zoom > 0.57}
    <div class="row detail">
      {#if c.category === 'Module'}{c.files.length}
        {c.files.length === 1 ? 'file' : 'files'} · {[...new Set(c.files.map((x) => x.language))].join(
          ', ',
        )}
      {:else}{c.neighbour ? 'From ' + f.group : f?.entry || c.category}
        {f && !c.neighbour ? '· ' + f.language : ''}{/if}
    </div>
  {/if}
</div>

<style>
  .card {
    box-sizing: border-box;
    overflow: hidden;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 10px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 0 13px;
    box-shadow: 0 4px 12px #0001;
  }
  .card:hover,
  .near {
    border-color: var(--tone);
  }
  .selected {
    outline: 2px solid var(--tone);
    background: var(--raised);
  }
  .dim {
    opacity: 0.55;
  }
  .far {
    border: 1px dashed var(--blue);
  }
  .card .row {
    flex-wrap: nowrap;
  }
  .neighbour {
    border-style: dashed;
  }
  .card .path {
    font-family: ui-monospace, monospace;
    white-space: normal;
    overflow-wrap: anywhere;
    line-height: 1.15;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .detail {
    font-size: 11px;
    color: var(--muted);
    margin-top: 3px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .card :global(svg) {
    color: var(--tone);
  }
  :global(.light) .card :global(svg) {
    color: color-mix(in srgb, var(--tone), black 38%);
  }
</style>
