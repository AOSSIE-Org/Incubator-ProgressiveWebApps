<script lang="ts">
  import type { Graph } from './analyze'
  import { tone } from '../../brand/colors'
  let { files }: { files: Graph } = $props()
  let all = $state(false)
  const rows = $derived.by(() => {
    const counts = new Map<string, number>()
    for (const f of files) counts.set(f.language, (counts.get(f.language) || 0) + 1)
    return [...counts]
      .sort((a, b) => b[1] - a[1])
      .map(([name, n]) => ({ name, n, percent: (100 * n) / files.length }))
  })
</script>

<h3>Languages <small>by file count</small></h3>
<div class="meter">
  {#each rows as r}<span style:width={r.percent + '%'} style:background={tone(r.name)}></span>{/each}
</div>
{#each rows.slice(0, all ? undefined : 3) as r}<div class="row lang">
    <i style:background={tone(r.name)}></i>{r.name}<small class="push">
      {r.n} · {Number(r.percent.toFixed(1))}%
    </small>
  </div>{/each}
{#if rows.length > 3}<button class="accent" onclick={() => (all = !all)}>
    {all ? 'Show less' : '+' + (rows.length - 3) + ' more'}
  </button>{/if}

<style>
  h3 small {
    text-transform: none;
    font-weight: 400;
    letter-spacing: 0;
    float: right;
  }
  .meter {
    display: flex;
    gap: 2px;
    border-radius: 8px;
    height: 7px;
    overflow: hidden;
    margin: 12px 0;
  }
  .lang {
    margin: 7px 0;
  }
  i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  button {
    padding: 4px 0;
    font-size: 12px;
  }
</style>
