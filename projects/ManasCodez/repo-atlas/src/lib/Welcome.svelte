<script lang="ts">
  import {
    FolderOpen,
    FileArchive,
    ArrowRight,
    GitBranch,
    ShieldCheck,
    Sparkles,
    ChevronRight,
    History,
    FileUp,
    Share2,
    Heart,
    BookOpen,
    Ellipsis,
  } from '@lucide/svelte'
  import { sample } from './example'
  const imports = [
    ...(sample.find((x) => x.path === 'src/main.ts')?.text || '').matchAll(/from '\.\/([^']+)'/g),
  ]
    .map((m) => m[1])
    .filter((p) => sample.some((f) => f.path === 'src/' + p + '.ts'))
  import Terrain from './Terrain.svelte'
  import type { Snippet } from 'svelte'
  import type { Workspace } from './storage'
  let {
    url = $bindable(),
    branch = $bindable(),
    online,
    tools,
    info,
    github,
    pick,
    example,
    recent,
    restore,
    manage,
    share,
  }: {
    url: string
    branch: string
    online: boolean
    tools: Snippet
    info: (s: string) => void
    github: () => void
    pick: (kind: string, f: FileList) => void
    example: () => void
    recent: Workspace[]
    restore: (w: Workspace) => void
    manage: (w: Workspace) => void
    share: () => void
  } = $props()
  let zip: HTMLInputElement, folder: HTMLInputElement, json: HTMLInputElement
  function selected(kind: string, e: Event) {
    const el = e.target as HTMLInputElement
    if (el.files?.length) pick(kind, el.files)
    el.value = ''
  }
</script>

<div class="welcome">
  <header class="row">
    <div class="wordmark"><img src="./logo.svg" width="35" alt="" />RepoAtlas</div>
    <nav class="row push">
      <button aria-label="Guide" title="Guide" onclick={() => info('Help')}>
        <BookOpen size={17} /><span>Guide</span>
      </button>{@render tools()}
    </nav>
  </header>
  <Terrain />
  <main>
    <h1>Understand any codebase.<br /><span class="accent">Find your first contribution.</span></h1>
    <p class="sub">
      Trace dependencies, inspect source and explore a repository with optional AI explanations.
    </p>
    <div class="box import stack">
      <form
        onsubmit={(e) => {
          e.preventDefault()
          github()
        }}
      >
        <div class="entry row">
          <GitBranch size={20} />
          <input
            type="url"
            required
            aria-label="GitHub repository URL"
            placeholder="https://github.com/owner/repository"
            bind:value={url}
          />
          <button class="primary" disabled={!online}>Analyse repository <ArrowRight size={17} /></button>
        </div>
        {#if url}<details open={!!branch}>
            <summary>Branch options</summary><input
              class="mt-2 w-full"
              aria-label="Branch"
              placeholder="Branch (optional)"
              bind:value={branch}
            />
          </details>{/if}
      </form>
      <div class="divider">or import locally</div>
      <div class="local">
        <button class="box" onclick={() => zip.click()}><FileArchive size={18} />Upload ZIP</button>
        {#if 'webkitdirectory' in document.createElement('input')}<button
            class="box"
            onclick={() => folder.click()}
          >
            <FolderOpen size={18} />Select folder
          </button>{/if}
        <button class="box" onclick={() => json.click()}><FileUp size={18} />Open workspace</button>
      </div>
    </div>
    <input hidden type="file" bind:this={zip} accept=".zip" onchange={(e) => selected('zip', e)} />
    <input
      hidden
      type="file"
      bind:this={folder}
      webkitdirectory
      multiple
      onchange={(e) => selected('folder', e)}
    />
    <input hidden type="file" bind:this={json} accept=".json" onchange={(e) => selected('json', e)} />
    <div class="privacy">
      <ShieldCheck size={15} /> Parsed in your browser.
      <a data-sveltekit-reload href="./privacy.html">Privacy details</a>
    </div>
    <button class="sample item box" onclick={example}>
      <svg
        class="sampleGraph"
        width="88"
        height="52"
        viewBox="0 0 88 52"
        role="img"
        aria-label={'main.ts imports ' + imports.join(', ')}
      >
        {#each imports as file, i}
          <path
            d={'M19 26 H39 V' + (8 + i * 18) + ' H63'}
            stroke="currentColor"
            stroke-width="1.5"
            fill="none"
          />
          <rect
            x="61"
            y={3 + i * 18}
            width="22"
            height="10"
            rx="3"
            fill={['#60a5fa', '#b59aff', '#facc15'][i]}
          >
            <title>{file}</title>
          </rect>
        {/each}
        <rect x="3" y="19" width="23" height="14" rx="4" fill="currentColor" />
      </svg><span>
        <b>Explore an example</b><small>Pocket Notes · TypeScript · {sample.length} files</small>
      </span><span class="push accent row">Open example <ChevronRight size={17} /></span>
    </button>
    <div class="aiNote"><Sparkles size={14} /> AI only receives source when you ask.</div>
    {#if recent.length}
      <h2 class="row section-label"><History size={15} /> Recent workspaces</h2>
      {#each recent as w}<div class="row recent">
          <button class="grow justify-start" onclick={() => restore(w)}>
            <span class="truncate" title={w.name}>{w.name}</span>
            <small class="push">{new Date(w.updated).toLocaleDateString()}</small>
          </button><button title="Manage workspace" onclick={() => manage(w)}>
            <Ellipsis size={18} />
          </button>
        </div>{/each}
    {/if}
  </main>
  <footer class="row">
    <a href="https://aossie.org/" class="row">
      <img alt="" src="./aossie-logo.svg" width="23" />Built for AOSSIE
    </a>
    <a data-sveltekit-reload href="./about.html">About</a><a data-sveltekit-reload href="./privacy.html">
      Privacy
    </a><a data-sveltekit-reload href="./terms.html">Terms</a>
    <button class="push" onclick={share}><Share2 size={15} /> Share</button><a
      class="row"
      href="https://buymeacoffee.com/aossie"
    >
      <Heart size={15} /> Donate
    </a>
  </footer>
</div>

<style>
  .welcome {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    position: relative;
    overflow: hidden;
    background: radial-gradient(
      ellipse at 50% 30%,
      color-mix(in srgb, var(--accent) 4%, transparent),
      transparent 53%
    );
  }
  header,
  footer {
    padding: 0 5%;
    height: 62px;
    border-bottom: 1px solid var(--line);
    color: var(--muted);
  }
  .wordmark {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 21px;
    color: var(--ink);
    font-weight: 680;
    letter-spacing: -0.8px;
  }
  main {
    width: min(706px, 92vw);
    margin: auto;
    position: relative;
    padding: clamp(24px, 4vh, 68px) 0 28px;
  }
  h1 {
    text-align: center;
    font-size: clamp(27px, 3.85vw, 48px);
    letter-spacing: -0.052em;
    line-height: 1.14;
    font-weight: 655;
  }
  .sub {
    font-size: 16px;
    max-width: 530px;
    margin: 14px auto 24px;
    text-align: center;
    text-wrap: balance;
  }
  .import {
    border-radius: 16px;
    padding: 17px;
    box-shadow: 0 16px 48px #0001;
    gap: 12px;
  }
  .entry {
    border: 1px solid color-mix(in srgb, var(--accent) 55%, var(--line));
    border-radius: 10px;
    padding: 6px 6px 6px 16px;
    background: var(--bg);
    color: var(--muted);
  }
  .entry:focus-within {
    outline: 2px solid var(--accent);
  }
  .entry input {
    flex: 1;
    background: none;
    border: none;
    outline: none;
    color: var(--ink);
    padding: 8px 3px;
  }
  .entry input::placeholder {
    color: var(--muted);
    font-weight: 400;
  }
  .primary {
    padding: 13px 17px;
  }
  .divider,
  .privacy {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    color: var(--muted);
    font-size: 12px;
  }
  .divider:before,
  .divider:after {
    content: '';
    height: 1px;
    flex: 1;
    background: var(--line);
  }
  .local {
    display: flex;
    gap: 10px;
  }
  .local button {
    flex: 1;
    background: var(--raised);
    padding: 12px 6px;
    font-size: 13px;
  }
  .privacy {
    margin: 12px auto 20px;
    gap: 5px;
  }
  .privacy a {
    padding: 0;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .sample {
    padding: 10px 16px;
    gap: 15px;
    border-radius: 12px;
  }
  .sample small {
    display: block;
    margin-top: 4px;
  }
  .sampleGraph {
    color: var(--accent);
  }
  .aiNote {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--muted);
    margin-top: 14px;
  }
  .recent {
    flex-wrap: nowrap;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 10px;
    margin-bottom: 6px;
  }
  .recent small {
    flex: none;
  }
  summary {
    font-size: 12px;
    color: var(--muted);
    cursor: pointer;
    margin-top: 10px;
  }
  .local button:hover,
  .sample:hover {
    border-color: var(--accent);
    background: var(--soft);
  }
  @media (max-width: 640px) {
    .sampleGraph {
      width: 60px;
    }
    .aiNote {
      font-size: 11px;
    }
  }
  .sample .push {
    font-size: 13px;
  }
  footer {
    border: 0;
    border-top: 1px solid var(--line);
    font-size: 13px;
    height: auto;
    min-height: 54px;
  }
  footer a[data-sveltekit-reload] {
    padding: 9px 11px;
    font-weight: 500;
  }
  footer a:first-child {
    margin-right: 16px;
  }
  @media (max-width: 640px) {
    header,
    footer {
      padding: 10px 4%;
      gap: 2px;
    }
    nav span,
    .sample .push {
      display: none;
    }
    nav {
      gap: 0;
    }
    .wordmark {
      font-size: 17px;
      gap: 6px;
    }
    .wordmark img {
      width: 28px;
    }
    main {
      padding: 36px 0;
    }
    .sub {
      font-size: 14px;
      margin: 16px auto 24px;
    }
    .import {
      padding: 13px;
      gap: 14px;
    }
    .entry {
      padding: 10px;
    }
    .entry input {
      flex-basis: 75%;
    }
    .primary {
      width: 100%;
    }
    .local {
      flex-wrap: wrap;
    }
    .local button {
      min-width: 42%;
      font-size: 12px;
    }
    .privacy {
      font-size: 11px;
      margin-bottom: 20px;
    }
    footer {
      justify-content: center;
      font-size: 12px;
    }
    footer button,
    footer a[data-sveltekit-reload] {
      padding: 8px;
    }
    footer .push {
      margin: 0;
    }
    .sample {
      padding: 13px;
    }
  }
</style>
