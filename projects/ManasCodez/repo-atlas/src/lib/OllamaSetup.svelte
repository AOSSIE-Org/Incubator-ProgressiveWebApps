<script lang="ts">
  const origin = window.location.origin
  let system = $state(
    /Windows/.test(navigator.userAgent)
      ? 'Windows'
      : /Macintosh/.test(navigator.userAgent)
        ? 'macOS'
        : 'Linux',
  )
  let feedback = $state('')
  const setup = $derived(
    system === 'macOS'
      ? 'launchctl setenv OLLAMA_ORIGINS "' + origin + '"'
      : system === 'Windows'
        ? origin
        : '[Service]\nEnvironment="OLLAMA_ORIGINS=' + origin + '"',
  )
  async function copy() {
    try {
      await navigator.clipboard.writeText(setup)
      feedback = 'Copied'
    } catch {
      feedback = 'Select the text above and copy it manually.'
    }
  }
</script>

<section>
  <p>
    <a class="accent" href="https://ollama.com/download" target="_blank" rel="noopener noreferrer">
      Install Ollama
    </a>
    on this device, start it and run <code>ollama pull qwen3.5:4b</code> if you need a model.
  </p>
  <details>
    <summary class="accent">Set up Ollama</summary>
    <div class="stack">
      <p>
        Try the connection first. If your browser asks for local network access, allow it. If Ollama
        rejects this site, allow its origin below. Only continue if you trust every page on <strong>
          {origin}
        </strong>.
      </p>
      <label>
        Operating system
        <select bind:value={system} onchange={() => (feedback = '')}>
          <option>macOS</option><option>Windows</option><option>Linux</option>
        </select>
      </label>
      {#if system === 'macOS'}
        <p>Quit Ollama from the menu bar. Run this command in Terminal, then reopen Ollama.</p>
      {:else if system === 'Windows'}
        <p>
          Quit Ollama from the system tray. Open “Edit environment variables for your account”. Set the
          user variable <code>OLLAMA_ORIGINS</code> to this value, save and reopen Ollama.
        </p>
      {:else}
        <p>
          For systemd, run <code>sudo systemctl edit ollama.service</code> and add these lines in the editor.
        </p>
      {/if}
      <output><code>{setup}</code></output>
      <div class="row">
        <button class="box" type="button" onclick={copy}>Copy setup text</button><span role="status">
          {feedback}
        </span>
      </div>
      {#if system === 'Linux'}
        <p>
          Save, then run <code>sudo systemctl daemon-reload</code> followed by
          <code>sudo systemctl restart ollama</code>.
        </p>
      {/if}
      <p>
        If you already allow other origins, keep them in the comma-separated list. After restarting
        Ollama, test the connection again.
        <a class="accent" href="https://docs.ollama.com/faq" target="_blank" rel="noopener noreferrer">
          Ollama guide ↗
        </a>
      </p>
    </div>
  </details>
</section>

<style>
  section {
    font-size: 13px;
    line-height: 1.5;
    color: var(--muted);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  summary {
    margin-top: 6px;
    font-weight: 600;
  }
  .stack {
    margin-top: 8px;
  }
  output {
    white-space: pre-wrap;
    user-select: all;
    border: 1px solid var(--line);
    padding: 8px;
    border-radius: 8px;
    color: var(--ink);
  }
</style>
