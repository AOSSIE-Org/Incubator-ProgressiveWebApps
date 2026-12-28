<section
	class="mx-auto max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
>
	<h1 class="text-2xl font-bold text-slate-900">Privacy Policy</h1>
	<p class="text-xs text-slate-500">Last updated: 2026-12-28 · CharityLens AU</p>

	<div class="space-y-3 text-sm leading-relaxed text-slate-700">
		<p>
			<strong>100% Local-First Architecture:</strong> CharityLens AU runs purely as a static client-side
			Progressive Web App. We operate no backend servers, databases, analytics trackers, or telemetry.
		</p>
		<p>
			<strong>Where Your Data Lives:</strong> Charity lookups, compliance notes, volunteer hours,
			donations, and grant acquittals are stored exclusively inside your own browser’s
			<code>IndexedDB</code> and <code>localStorage</code>. Clearing browser site data deletes them;
			you can export portable JSON/CSV backups anytime.
		</p>
		<p>
			<strong>AI Providers (Optional):</strong>
		</p>
		<ul class="list-disc space-y-1 pl-5">
			<li>
				<strong>In-Browser WebLLM:</strong> Runs locally via WebGPU inside your browser; model weights
				are fetched directly from CDN ESM packages only if you initiate them.
			</li>
			<li>
				<strong>Local Ollama:</strong> Sends prompts solely to the local endpoint you specify (e.g.
				<code>http://localhost:11434</code>).
			</li>
			<li>
				<strong>Cloud BYOK:</strong> If you explicitly enter your own API key and press Generate,
				your browser sends that prompt directly to your selected provider (OpenAI-compatible, Google
				Gemini, or Anthropic). Your API key stays in your browser’s <code>localStorage</code> and is never
				transmitted to AOSSIE or the app authors.
			</li>
		</ul>
	</div>
</section>
