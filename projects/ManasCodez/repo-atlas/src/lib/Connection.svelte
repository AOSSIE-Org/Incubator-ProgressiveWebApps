<script lang="ts">
  import { getContext } from 'svelte'
  const trace = getContext<{ edge: (id: string) => string }>('trace')
  import { BaseEdge, type EdgeProps } from '@xyflow/svelte'
  import { rounded, type routes } from './routing'
  let { id, markerEnd, style, label, interactionWidth, data }: EdgeProps = $props()
  const route = $derived(data as ReturnType<typeof routes>[number] & { color: string })
  const path = $derived(rounded(route.points))
  const width = $derived(String(label).length * 7 + 12)
</script>

<g class={trace.edge(id)}>
  <BaseEdge {id} {path} {style} {markerEnd} {interactionWidth} />
  {#if label}
    <g transform={'translate(' + route.labelX + ' ' + route.labelY + ')'} pointer-events="none">
      <rect x={-width / 2} y="-10" {width} height="20" rx="6" fill="var(--panel)" stroke={route.color} />
      <text text-anchor="middle" y="4" fill="var(--ink)" font-size="11">{label}</text>
    </g>
  {/if}
</g>

<style>
  .dim {
    opacity: 0.23;
  }
  .near :global(.svelte-flow__edge-path) {
    opacity: 1 !important;
    stroke-width: 2.7 !important;
  }
</style>
