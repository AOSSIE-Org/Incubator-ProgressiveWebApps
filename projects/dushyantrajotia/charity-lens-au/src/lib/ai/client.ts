import type { AiSettings } from '../au/types';

export interface AiCompletionResult {
	text: string;
	providerLabel: string;
}

export function isWebGpuSupported(): boolean {
	return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

type WebLlmEngine = {
	chat: {
		completions: {
			create: (opts: {
				messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
				temperature?: number;
			}) => Promise<{ choices: { message?: { content?: string | null } }[] }>;
		};
	};
};

let cachedBrowserEngine: { model: string; engine: WebLlmEngine } | null = null;

async function runBrowserWebLlm(
	settings: AiSettings,
	systemPrompt: string,
	userPrompt: string,
	onProgress?: (msg: string) => void
): Promise<AiCompletionResult> {
	if (!isWebGpuSupported()) {
		throw new Error(
			'WebGPU is not available in this browser. Switch to Ollama (local) or Cloud BYOK, or use Chrome/Edge 113+ with WebGPU enabled.'
		);
	}

	onProgress?.(`Loading in-browser WebLLM runtime (${settings.browserModel})...`);
	// Loaded lazily from official CDN ESM only when the user opts into the in-browser model.
	const webllmUrl = 'https://esm.run/@mlc-ai/web-llm@0.2.79';
	const webllm = (await import(/* @vite-ignore */ webllmUrl)) as {
		CreateMLCEngine: (
			model: string,
			opts?: { initProgressCallback?: (report: { text?: string }) => void }
		) => Promise<WebLlmEngine>;
	};

	if (!cachedBrowserEngine || cachedBrowserEngine.model !== settings.browserModel) {
		const engine = await webllm.CreateMLCEngine(settings.browserModel, {
			initProgressCallback: (report) => {
				if (report.text) onProgress?.(report.text);
			}
		});
		cachedBrowserEngine = { model: settings.browserModel, engine };
	}

	onProgress?.('Generating response locally in browser...');
	const reply = await cachedBrowserEngine.engine.chat.completions.create({
		messages: [
			{ role: 'system', content: systemPrompt },
			{ role: 'user', content: userPrompt }
		],
		temperature: 0.2
	});

	return {
		text: reply.choices[0]?.message?.content?.trim() || 'No output returned by in-browser model.',
		providerLabel: `In-Browser WebLLM (${settings.browserModel})`
	};
}

async function runOllama(
	settings: AiSettings,
	systemPrompt: string,
	userPrompt: string,
	onProgress?: (msg: string) => void
): Promise<AiCompletionResult> {
	const baseUrl = settings.ollamaUrl.replace(/\/+$/, '');
	onProgress?.(`Sending grounded prompt to local Ollama (${settings.ollamaModel})...`);
	const res = await fetch(`${baseUrl}/api/chat`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			model: settings.ollamaModel,
			stream: false,
			options: { temperature: 0.2 },
			messages: [
				{ role: 'system', content: systemPrompt },
				{ role: 'user', content: userPrompt }
			]
		})
	});

	if (!res.ok) {
		const body = await res.text();
		throw new Error(
			`Ollama request failed (${res.status}): ${body || 'Check that Ollama is running with OLLAMA_ORIGINS=*.'}`
		);
	}

	const data = (await res.json()) as { message?: { content?: string } };
	return {
		text: data.message?.content?.trim() || 'Empty response from Ollama.',
		providerLabel: `Local Ollama (${settings.ollamaModel})`
	};
}

function validateCloudEndpoint(raw: string): string {
	const trimmed = raw.trim() || 'https://api.openai.com/v1/chat/completions';
	let parsed: URL;
	try {
		parsed = new URL(trimmed);
	} catch {
		throw new Error('Invalid OpenAI-compatible endpoint URL.');
	}
	const isLoopback =
		parsed.hostname === 'localhost' ||
		parsed.hostname === '127.0.0.1' ||
		parsed.hostname === '[::1]';
	if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && isLoopback)) {
		return parsed.toString();
	}
	throw new Error(
		'Cloud BYOK endpoint must use HTTPS (plain HTTP is allowed only for localhost / 127.0.0.1).'
	);
}

async function runCloudByok(
	settings: AiSettings,
	systemPrompt: string,
	userPrompt: string,
	onProgress?: (msg: string) => void
): Promise<AiCompletionResult> {
	const key = (settings.cloudKeys?.[settings.cloudKind] ?? settings.cloudApiKey ?? '').trim();
	if (!key) {
		throw new Error('Please enter your own API key (BYOK) before running a cloud model.');
	}

	onProgress?.(`Calling ${settings.cloudKind.toUpperCase()} directly from your browser...`);

	if (settings.cloudKind === 'gemini') {
		const model = settings.cloudModel || 'gemini-2.0-flash';
		const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
		const res = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				systemInstruction: { parts: [{ text: systemPrompt }] },
				contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
				generationConfig: { temperature: 0.2 }
			})
		});
		if (!res.ok) {
			throw new Error(`Gemini API error (${res.status}): ${await res.text()}`);
		}
		const data = (await res.json()) as {
			candidates?: { content?: { parts?: { text?: string }[] } }[];
		};
		const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
		return { text: text.trim(), providerLabel: `Cloud BYOK (Gemini ${model})` };
	}

	if (settings.cloudKind === 'anthropic') {
		const model = settings.cloudModel || 'claude-3-5-haiku-latest';
		const res = await fetch('https://api.anthropic.com/v1/messages', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'x-api-key': key,
				'anthropic-version': '2023-06-01',
				'anthropic-dangerous-direct-browser-access': 'true'
			},
			body: JSON.stringify({
				model,
				max_tokens: 1200,
				temperature: 0.2,
				system: systemPrompt,
				messages: [{ role: 'user', content: userPrompt }]
			})
		});
		if (!res.ok) {
			throw new Error(`Anthropic API error (${res.status}): ${await res.text()}`);
		}
		const data = (await res.json()) as { content?: { text?: string }[] };
		const text = data.content?.map((c) => c.text ?? '').join('') ?? '';
		return { text: text.trim(), providerLabel: `Cloud BYOK (Anthropic ${model})` };
	}

	// OpenAI-compatible (OpenAI, OpenRouter, Groq, etc.)
	const endpoint = validateCloudEndpoint(settings.cloudEndpoint);
	const model = settings.cloudModel || 'gpt-4o-mini';
	const res = await fetch(endpoint, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${key}`
		},
		body: JSON.stringify({
			model,
			temperature: 0.2,
			messages: [
				{ role: 'system', content: systemPrompt },
				{ role: 'user', content: userPrompt }
			]
		})
	});
	if (!res.ok) {
		throw new Error(`OpenAI-compatible API error (${res.status}): ${await res.text()}`);
	}
	const data = (await res.json()) as {
		choices?: { message?: { content?: string } }[];
	};
	return {
		text: data.choices?.[0]?.message?.content?.trim() || '',
		providerLabel: `Cloud BYOK (${model})`
	};
}

export async function generateGroundedDraft(
	settings: AiSettings,
	systemPrompt: string,
	userPrompt: string,
	onProgress?: (msg: string) => void
): Promise<AiCompletionResult> {
	if (settings.mode === 'browser') {
		return runBrowserWebLlm(settings, systemPrompt, userPrompt, onProgress);
	}
	if (settings.mode === 'ollama') {
		return runOllama(settings, systemPrompt, userPrompt, onProgress);
	}
	return runCloudByok(settings, systemPrompt, userPrompt, onProgress);
}
