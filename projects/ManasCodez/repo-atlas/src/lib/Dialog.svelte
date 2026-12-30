<script lang="ts">
  import { X } from '@lucide/svelte'
  import { onMount, type Snippet } from 'svelte'
  let {
    title,
    close,
    children,
    wide = false,
  }: { title: string; close: () => void; children: Snippet; wide?: boolean } = $props()
  let dialog: HTMLDialogElement
  onMount(() => {
    dialog.showModal()
    return () => dialog.close()
  })
</script>

<dialog bind:this={dialog} aria-label={title} oncancel={close} style:width={wide ? '940px' : '530px'}>
  <div class="row mb-4">
    <h2>{title}</h2>
    <button class="push" title="Close" onclick={close}><X size={19} /></button>
  </div>
  <div class="stack">{@render children()}</div>
</dialog>

<style>
  dialog {
    margin: auto;
    border: 1px solid var(--line);
    background: var(--panel);
    color: var(--ink);
    padding: 22px;
    border-radius: 16px;
    max-height: 90dvh;
    max-width: 94vw;
    overflow-wrap: anywhere;
  }
  dialog::backdrop {
    background: #030710bb;
  }
</style>
