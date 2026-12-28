<script lang="ts">
  let { code }: { code: string } = $props()
  const tokens =
    /("[^"]*"|'[^']*'|\/\/.*|\b(?:import|export|from|const|function|let|async|await|class|return|fetch|type|interface|default)\b)/g
</script>

<pre>{#each code.slice(0, 900).split(tokens) as part, i}{#if i % 2}<span
        style:color={/^[a-z]/.test(part) ? 'var(--blue)' : 'var(--accent)'}>{part}</span
      >{:else}{part}{/if}{/each}{code.length > 900 ? '…' : ''}</pre>

<style>
  pre {
    padding: 12px;
    border-radius: 8px;
    background: var(--bg);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font:
      12px/1.65 ui-monospace,
      monospace;
    max-height: 200px;
    overflow: auto;
  }
</style>
