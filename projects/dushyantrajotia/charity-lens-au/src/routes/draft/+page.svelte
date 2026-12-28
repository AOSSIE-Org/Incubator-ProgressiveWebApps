<script lang="ts">
	import { generateGroundedDraft, isWebGpuSupported } from '$lib/ai/client';
	import { buildGroundedPrompt, type DraftTaskKind } from '$lib/ai/prompts';
	import type { AiProviderMode, CloudProviderKind } from '$lib/au/types';
	import { workspace } from '$lib/stores/workspace.svelte';

	let task = $state<DraftTaskKind>('grant_response');
	let targetGrantQuestion = $state(
		'Describe the community need in your area and how your volunteer team will deliver and acquit this project.'
	);
	let roughNotes = $state('');
	let statusText = $state('');
	let errorText = $state('');
	let outputText = $state('');
	let usedProvider = $state('');
	let running = $state(false);
	let showPromptPreview = $state(false);
	let requestSeq = 0;
	let submittedPrompt = $state<{ systemPrompt: string; userPrompt: string } | null>(null);

	const builtPrompt = $derived(
		buildGroundedPrompt({
			task,
			charity: workspace.activeCharity,
			seifa: workspace.activeSeifa,
			volunteers: workspace.volunteers,
			donations: workspace.donations,
			grants: workspace.grants,
			compliance: workspace.compliance,
			targetGrantQuestion,
			roughNotes
		})
	);
	const previewPrompt = $derived(submittedPrompt ?? builtPrompt);

	function updateMode(mode: AiProviderMode) {
		workspace.updateAiSettings({ ...workspace.aiSettings, mode });
	}

	function updateCloudKind(cloudKind: CloudProviderKind) {
		const defaults: Record<CloudProviderKind, { endpoint: string; model: string }> = {
			openai: {
				endpoint: 'https://api.openai.com/v1/chat/completions',
				model: 'gpt-4o-mini'
			},
			gemini: {
				endpoint: 'https://generativelanguage.googleapis.com/v1beta',
				model: 'gemini-2.0-flash'
			},
			anthropic: {
				endpoint: 'https://api.anthropic.com/v1/messages',
				model: 'claude-3-5-haiku-latest'
			}
		};
		const nextKeys = {
			...(workspace.aiSettings.cloudKeys ?? { openai: '', gemini: '', anthropic: '' })
		};
		workspace.updateAiSettings({
			...workspace.aiSettings,
			cloudKind,
			cloudEndpoint: defaults[cloudKind].endpoint,
			cloudModel: defaults[cloudKind].model,
			cloudKeys: nextKeys,
			cloudApiKey: nextKeys[cloudKind] ?? ''
		});
	}

	function updateCloudEndpoint(nextEndpoint: string) {
		const prevEndpoint = workspace.aiSettings.cloudEndpoint;
		const nextKeys = {
			...(workspace.aiSettings.cloudKeys ?? { openai: '', gemini: '', anthropic: '' })
		};
		if (nextEndpoint.trim() !== prevEndpoint.trim()) {
			nextKeys.openai = '';
		}
		workspace.updateAiSettings({
			...workspace.aiSettings,
			cloudEndpoint: nextEndpoint,
			cloudKeys: nextKeys,
			cloudApiKey: nextKeys.openai
		});
	}

	function updateCloudApiKey(nextKey: string) {
		const nextKeys = {
			...(workspace.aiSettings.cloudKeys ?? { openai: '', gemini: '', anthropic: '' }),
			[workspace.aiSettings.cloudKind]: nextKey
		};
		workspace.updateAiSettings({
			...workspace.aiSettings,
			cloudKeys: nextKeys,
			cloudApiKey: nextKey
		});
	}

	async function runDraft() {
		const seq = ++requestSeq;
		const capturedPrompt = { ...builtPrompt };
		const capturedSettings = {
			...workspace.aiSettings,
			cloudKeys: {
				...(workspace.aiSettings.cloudKeys ?? { openai: '', gemini: '', anthropic: '' })
			}
		};
		running = true;
		errorText = '';
		submittedPrompt = capturedPrompt;
		statusText = 'Preparing grounded prompt...';
		try {
			const res = await generateGroundedDraft(
				capturedSettings,
				capturedPrompt.systemPrompt,
				capturedPrompt.userPrompt,
				(msg) => {
					if (seq === requestSeq) statusText = msg;
				}
			);
			if (seq !== requestSeq) return;
			outputText = res.text;
			usedProvider = res.providerLabel;
			statusText = 'Draft ready.';
		} catch (err) {
			if (seq !== requestSeq) return;
			errorText = err instanceof Error ? err.message : String(err);
			statusText = '';
		} finally {
			if (seq === requestSeq) {
				running = false;
			}
		}
	}

	async function copyOutput() {
		if (!outputText || !navigator.clipboard) return;
		await navigator.clipboard.writeText(outputText);
		statusText = 'Copied draft to clipboard.';
	}
</script>

<div class="space-y-6">
	<section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
		<h1 class="text-xl font-bold text-slate-900">
			Grounded AI Grant &amp; Board Summary Studio (I1)
		</h1>
		<p class="mt-1 text-xs text-slate-600">
			Choose between an <strong>in-browser model (WebGPU)</strong>, a <strong>local Ollama</strong>
			server, or your own <strong>Cloud BYOK API key</strong>. Only your verified local charity
			profile, ABS SEIFA deciles, and IndexedDB ledger totals are injected — missing facts are
			marked
			<code>[VERIFY: ...]</code> instead of invented.
		</p>
	</section>

	<div class="grid gap-6 lg:grid-cols-12">
		<section
			class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
		>
			<h2 class="text-sm font-bold text-slate-900">1. Choose AI Runtime</h2>

			<div class="grid grid-cols-3 gap-2 text-xs font-semibold">
				<button
					type="button"
					onclick={() => updateMode('browser')}
					class="rounded-lg px-2.5 py-2 {workspace.aiSettings.mode === 'browser'
						? 'bg-teal-900 text-white'
						: 'bg-slate-100 text-slate-700 hover:bg-slate-200'}"
				>
					In-Browser
				</button>
				<button
					type="button"
					onclick={() => updateMode('ollama')}
					class="rounded-lg px-2.5 py-2 {workspace.aiSettings.mode === 'ollama'
						? 'bg-teal-900 text-white'
						: 'bg-slate-100 text-slate-700 hover:bg-slate-200'}"
				>
					Local Ollama
				</button>
				<button
					type="button"
					onclick={() => updateMode('cloud')}
					class="rounded-lg px-2.5 py-2 {workspace.aiSettings.mode === 'cloud'
						? 'bg-teal-900 text-white'
						: 'bg-slate-100 text-slate-700 hover:bg-slate-200'}"
				>
					Cloud BYOK
				</button>
			</div>

			{#if workspace.aiSettings.mode === 'browser'}
				<div class="space-y-2 rounded-xl bg-slate-50 p-3 text-xs ring-1 ring-slate-200">
					<p class="font-medium text-slate-800">
						WebGPU Status: {isWebGpuSupported() ? 'Available' : 'Not detected in this browser'}
					</p>
					<label class="block">
						<span class="text-slate-600">WebLLM Model ID</span>
						<input
							type="text"
							value={workspace.aiSettings.browserModel}
							onchange={(e) =>
								workspace.updateAiSettings({
									...workspace.aiSettings,
									browserModel: (e.target as HTMLInputElement).value
								})}
							class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
						/>
					</label>
					<p class="text-[11px] text-slate-500">
						Weights download directly to browser cache on first run (~700 MB+ depending on model).
					</p>
				</div>
			{:else if workspace.aiSettings.mode === 'ollama'}
				<div class="space-y-2 rounded-xl bg-slate-50 p-3 text-xs ring-1 ring-slate-200">
					<label class="block">
						<span class="text-slate-600">Ollama Base URL</span>
						<input
							type="url"
							value={workspace.aiSettings.ollamaUrl}
							onchange={(e) =>
								workspace.updateAiSettings({
									...workspace.aiSettings,
									ollamaUrl: (e.target as HTMLInputElement).value
								})}
							class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
						/>
					</label>
					<label class="block">
						<span class="text-slate-600">Local Model Name</span>
						<input
							type="text"
							value={workspace.aiSettings.ollamaModel}
							onchange={(e) =>
								workspace.updateAiSettings({
									...workspace.aiSettings,
									ollamaModel: (e.target as HTMLInputElement).value
								})}
							class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
						/>
					</label>
					<p class="text-[11px] text-slate-500">
						Tip: Start Ollama with <code>OLLAMA_ORIGINS=*</code> so browser requests are permitted.
					</p>
				</div>
			{:else}
				<div class="space-y-2 rounded-xl bg-slate-50 p-3 text-xs ring-1 ring-slate-200">
					<label class="block">
						<span class="text-slate-600">Provider</span>
						<select
							value={workspace.aiSettings.cloudKind}
							onchange={(e) =>
								updateCloudKind((e.target as HTMLSelectElement).value as CloudProviderKind)}
							class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
						>
							<option value="openai">OpenAI-Compatible (OpenAI / OpenRouter / Groq)</option>
							<option value="gemini">Google Gemini</option>
							<option value="anthropic">Anthropic Claude</option>
						</select>
					</label>
					{#if workspace.aiSettings.cloudKind === 'openai'}
						<label class="block">
							<span class="text-slate-600">Chat Completions Endpoint (HTTPS or localhost)</span>
							<input
								type="url"
								value={workspace.aiSettings.cloudEndpoint}
								onchange={(e) => updateCloudEndpoint((e.target as HTMLInputElement).value)}
								class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
							/>
						</label>
					{/if}
					<label class="block">
						<span class="text-slate-600">Model ID</span>
						<input
							type="text"
							value={workspace.aiSettings.cloudModel}
							onchange={(e) =>
								workspace.updateAiSettings({
									...workspace.aiSettings,
									cloudModel: (e.target as HTMLInputElement).value
								})}
							class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
						/>
					</label>
					<label class="block">
						<span class="text-slate-600">
							Your {workspace.aiSettings.cloudKind.toUpperCase()} API Key (stored in localStorage only)
						</span>
						<input
							type="password"
							value={workspace.aiSettings.cloudKeys?.[workspace.aiSettings.cloudKind] ??
								workspace.aiSettings.cloudApiKey}
							onchange={(e) => updateCloudApiKey((e.target as HTMLInputElement).value)}
							placeholder="Paste your own key..."
							class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
						/>
					</label>
				</div>
			{/if}

			<div class="space-y-3 pt-2">
				<h2 class="text-sm font-bold text-slate-900">2. Grounded Task &amp; Notes</h2>
				<select
					bind:value={task}
					aria-label="Drafting task"
					class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
				>
					<option value="grant_response">Grant Application Question Response</option>
					<option value="board_brief">Committee / Board Compliance Brief</option>
					<option value="acquittal_summary">Grant Acquittal &amp; Impact Summary</option>
				</select>

				{#if task === 'grant_response'}
					<label class="block text-xs">
						<span class="font-medium text-slate-700">Grant Portal Question</span>
						<textarea
							rows="2"
							bind:value={targetGrantQuestion}
							class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"></textarea>
					</label>
				{/if}

				<label class="block text-xs">
					<span class="font-medium text-slate-700">Volunteer Bullet Notes / Rough Context</span>
					<textarea
						rows="4"
						bind:value={roughNotes}
						placeholder="e.g. Need $4,500 for commercial fridge at Tuesday pantry; 14 volunteers run 35 food hampers/week..."
						class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"></textarea>
				</label>

				<div class="flex flex-wrap gap-2">
					<button
						type="button"
						disabled={running}
						onclick={runDraft}
						class="rounded-lg bg-teal-900 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-950 disabled:opacity-60"
					>
						{running ? 'Generating...' : 'Generate Grounded Draft'}
					</button>
					<button
						type="button"
						onclick={() => (showPromptPreview = !showPromptPreview)}
						class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
					>
						{showPromptPreview ? 'Hide Grounded Prompt' : 'Inspect Prompt'}
					</button>
				</div>
			</div>
		</section>

		<section
			class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7"
		>
			<div class="flex items-center justify-between gap-2">
				<h2 class="text-sm font-bold text-slate-900">Draft Output</h2>
				{#if outputText}
					<button
						type="button"
						onclick={copyOutput}
						class="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
					>
						Copy Draft
					</button>
				{/if}
			</div>

			{#if statusText}
				<p class="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 ring-1 ring-slate-200">
					{statusText}
				</p>
			{/if}

			{#if errorText}
				<p
					class="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800 ring-1 ring-red-200"
				>
					{errorText}
				</p>
			{/if}

			{#if showPromptPreview}
				<div class="rounded-xl bg-slate-900 p-3 text-[11px] text-slate-100">
					<div class="mb-1 font-semibold text-amber-300">
						{submittedPrompt
							? 'Captured Prompt Submitted for This Draft:'
							: 'Live Grounded Prompt Preview:'}
					</div>
					<pre class="max-h-60 overflow-auto whitespace-pre-wrap">{previewPrompt.systemPrompt}

{previewPrompt.userPrompt}</pre>
				</div>
			{/if}

			{#if outputText}
				{#if usedProvider}
					<p class="text-[11px] font-medium text-teal-800">Generated via: {usedProvider}</p>
				{/if}
				<textarea
					rows="16"
					bind:value={outputText}
					class="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm leading-relaxed"
				></textarea>
			{:else}
				<div
					class="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-xs text-slate-600"
				>
					<p class="font-semibold text-slate-800">No draft generated yet.</p>
					<p class="mt-1">
						Click <strong>Inspect Prompt</strong> at any time to verify the exact ACNC profile, SEIFA
						context, and ledger totals passed to your chosen AI backend. You can also copy the prompt
						into any offline tool manually.
					</p>
				</div>
			{/if}
		</section>
	</div>
</div>
