<script lang="ts" generics="T">
  import type { Snippet } from 'svelte'
  let { items, children }: { items: T[]; children: Snippet<[T]> } = $props()
  let start = $state(0)
  const page = $derived(start >= items.length ? 0 : start)
</script>

{#each items.slice(page, page + 12) as x}{@render children(x)}{:else}<p>No matches</p>{/each}
{#if items.length > 12}<div class="row">
    <button disabled={!page} onclick={() => (start = page - 12)}>Previous</button><small>
      {page + 1}–{Math.min(page + 12, items.length)} / {items.length}
    </small><button disabled={page + 12 >= items.length} onclick={() => (start = page + 12)}>
      Next
    </button>
  </div>{/if}
