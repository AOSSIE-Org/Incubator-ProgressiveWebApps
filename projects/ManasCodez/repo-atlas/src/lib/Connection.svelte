<script lang="ts">
  import { BaseEdge, type EdgeProps } from '@xyflow/svelte'
  import { rounded, type routes } from './routing'
  let { id, markerEnd, style, label, interactionWidth, data }: EdgeProps = $props()
  const route = $derived(data as ReturnType<typeof routes>[number])
  const path = $derived(rounded(route.points))
  const width = $derived(String(label).length * 7 + 12)
</script>

<BaseEdge {id} {path} {style} {markerEnd} {interactionWidth} />
{#if label}
  <g transform={'translate(' + route.labelX + ' ' + route.labelY + ')'} pointer-events="none">
    <rect x={-width / 2} y="-10" {width} height="20" rx="6" fill="var(--raised)" stroke="var(--line)" />
    <text text-anchor="middle" y="4" fill="var(--ink)" font-size="11">{label}</text>
  </g>
{/if}
