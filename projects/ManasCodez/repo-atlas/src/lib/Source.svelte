<script lang="ts">
  import Dialog from './Dialog.svelte'
  import { tick } from 'svelte'
  import type { FileNode, Ref } from './analyze'
  let {
    file,
    range,
    close,
    go,
  }: { file: FileNode; range: Ref; close: () => void; go: (path: string) => void } = $props()
  let last = -1,
    previous = ''
  let q = $state(''),
    start = $state(0),
    notice = $state('')
  let lines = $derived(file.text.split(/\r?\n/))
  const tokens =
    /("[^"]*"|'[^']*'|\/\/.*|\b(?:export|import|from|const|function|let|return|class|interface|type|async|await|new|if|else|default)\b)/g
  function jump(line: number) {
    start = Math.max(0, line - 40)
    tick().then(() => document.getElementById('l' + line)?.scrollIntoView({ block: 'center' }))
  }
  $effect(() => jump(range.startLine))
  function find() {
    const i = lines.findIndex(
      (l, i) => i > (previous === q ? last : -1) && l.toLowerCase().includes(q.toLowerCase()),
    )
    previous = q
    last = i
    if (i >= 0) {
      jump(i + 1)
      notice = 'Line ' + (i + 1)
    } else {
      start = 0
      notice = 'End of file'
    }
  }
</script>

<Dialog title={file.path} {close} wide>
  <div class="row">
    <input
      placeholder="Find in file"
      aria-label="Find in file"
      bind:value={q}
      onkeydown={(e) => {
        if (e.key === 'Enter') find()
      }}
    /><button onclick={find}>Find</button>
    <button
      onclick={async () => {
        try {
          await navigator.clipboard.writeText(
            window.getSelection()?.toString() ||
              lines.slice(range.startLine - 1, range.endLine).join('\n'),
          )
          notice = 'Copied'
        } catch {
          notice = 'Clipboard unavailable'
        }
      }}
    >
      Copy selection
    </button><small>{notice}</small>
  </div>
  <div class="code">
    {#each lines.slice(start, start + 300) as line, i}
      {const n = $derived(start + i + 1)}
      <div
        id={'l' + n}
        class={{
          highlight:
            (n >= range.startLine && n <= range.endLine) ||
            (!!q && line.toLowerCase().includes(q.toLowerCase())),
        }}
      >
        <span>{n}</span>{#each line.slice(0, 4000).split(tokens) as part, j}{#if j % 2}<b
              style:color={/^[a-z]/.test(part) ? 'var(--blue)' : 'var(--accent)'}
            >
              {part}
            </b>{:else}{part}{/if}{/each}{line.length > 4000 ? '…' : ''}
      </div>
    {/each}
  </div>
  <div class="row">
    <button disabled={!start} onclick={() => (start = Math.max(0, start - 300))}>Previous</button><button
      disabled={start + 300 >= lines.length}
      onclick={() => (start += 300)}
    >
      Next
    </button><button onclick={close}>Back to map</button>
  </div>
  <div class="row">
    {#each file.edges as e}{#if e.target}<button class="box" onclick={() => go(e.target!)}>
          {e.target}
        </button>{/if}{/each}
  </div>
</Dialog>

<style>
  .code {
    background: var(--bg);
    overflow: auto;
    max-height: 55vh;
    font:
      13px/1.9 ui-monospace,
      monospace;
    white-space: pre;
    padding: 12px 0;
  }
  .code div {
    width: max-content;
    min-width: 100%;
    padding-right: 24px;
  }
  .highlight {
    background: color-mix(in srgb, var(--accent) 13%, transparent);
  }
  span {
    display: inline-block;
    width: 60px;
    text-align: right;
    padding-right: 18px;
    color: var(--muted);
    user-select: none;
  }
</style>
