<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { formatAbn } from '$lib/au/abn';
	import { workspace } from '$lib/stores/workspace.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	interface BeforeInstallPromptEvent extends Event {
		prompt: () => Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
	}

	let isOnline = $state(true);
	let installPrompt = $state<BeforeInstallPromptEvent | null>(null);
	let shareToast = $state('');
	let initFailed = $state<string | null>(null);

	const navLinks = [
		{ path: '/' as const, label: 'Lookup & Context' },
		{ path: '/compliance' as const, label: 'Compliance' },
		{ path: '/ledger' as const, label: 'Ledger & Grants' },
		{ path: '/draft' as const, label: 'AI Draft Studio' },
		{ path: '/data' as const, label: 'Open Data' }
	];

	async function initializeWorkspace() {
		initFailed = null;
		try {
			await workspace.init();
		} catch (err) {
			initFailed =
				err instanceof Error ? err.message : 'Could not open local browser storage (IndexedDB).';
		}
	}

	onMount(() => {
		void initializeWorkspace();
		isOnline = navigator.onLine;

		const handleOnline = () => {
			isOnline = true;
		};
		const handleOffline = () => {
			isOnline = false;
		};
		const handleInstallPrompt = (e: Event) => {
			e.preventDefault();
			installPrompt = e as BeforeInstallPromptEvent;
		};

		window.addEventListener('online', handleOnline);
		window.addEventListener('offline', handleOffline);
		window.addEventListener('beforeinstallprompt', handleInstallPrompt);

		return () => {
			window.removeEventListener('online', handleOnline);
			window.removeEventListener('offline', handleOffline);
			window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
		};
	});

	async function triggerInstall() {
		if (!installPrompt) return;
		await installPrompt.prompt();
		await installPrompt.userChoice;
		installPrompt = null;
	}

	async function shareApp() {
		const shareData = {
			title: 'CharityLens AU',
			text: 'Offline-first compliance, volunteer/grant ledger, and local AI workspace for Australian not-for-profits.',
			url: window.location.href
		};
		try {
			if (navigator.share) {
				await navigator.share(shareData);
			} else if (navigator.clipboard) {
				await navigator.clipboard.writeText(window.location.href);
				shareToast = 'Link copied!';
				setTimeout(() => (shareToast = ''), 2500);
			}
		} catch {
			// User cancelled native share sheet.
		}
	}

	function isCurrentRoute(path: '/' | '/compliance' | '/ledger' | '/draft' | '/data'): boolean {
		const current = page.url.pathname;
		const resolved = resolve(path);
		return current === resolved;
	}
</script>

<div class="flex min-h-screen flex-col bg-slate-50 text-slate-900">
	<header class="border-b border-slate-200 bg-white shadow-xs">
		<div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
			<a href={resolve('/')} class="flex items-center gap-3 no-underline">
				<img src="./logo.svg" alt="CharityLens AU" class="h-9 w-9 rounded-lg" />
				<div>
					<span class="block text-base font-bold tracking-tight text-slate-900">
						CharityLens AU
					</span>
					<span class="block text-xs text-slate-600">
						Offline-First NFP Compliance &amp; Grant Workspace
					</span>
				</div>
			</a>

			<div class="flex flex-wrap items-center gap-2 text-xs">
				<span
					class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium {isOnline
						? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
						: 'bg-amber-50 text-amber-900 ring-1 ring-amber-300'}"
				>
					<span class="h-2 w-2 rounded-full {isOnline ? 'bg-emerald-600' : 'bg-amber-600'}"></span>
					{isOnline ? 'Online · Local-First Ready' : 'Offline Mode Active'}
				</span>

				<span
					class="hidden rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700 sm:inline-flex"
					title="Active charity workspace"
				>
					Active: {workspace.activeCharity.legalName.slice(0, 28)} ({formatAbn(
						workspace.activeCharity.abn
					)})
				</span>

				{#if installPrompt}
					<button
						type="button"
						onclick={triggerInstall}
						class="rounded-lg bg-teal-800 px-3 py-1.5 font-semibold text-white transition hover:bg-teal-900"
					>
						Install PWA
					</button>
				{/if}
			</div>
		</div>

		<nav aria-label="Primary navigation" class="border-t border-slate-100 bg-slate-50/70">
			<div class="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2">
				{#each navLinks as item (item.path)}
					<a
						href={resolve(item.path)}
						class="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition {isCurrentRoute(
							item.path
						)
							? 'bg-teal-900 text-white shadow-xs'
							: 'text-slate-700 hover:bg-slate-200/70'}"
					>
						{item.label}
					</a>
				{/each}
			</div>
		</nav>
	</header>

	<main class="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
		{#if initFailed}
			<div
				role="alert"
				class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
			>
				<div>
					<strong>Local Workspace Storage Unavailable:</strong>
					{initFailed}
				</div>
				<button
					type="button"
					onclick={initializeWorkspace}
					class="rounded-lg bg-red-800 px-3 py-1.5 font-semibold text-white hover:bg-red-900"
				>
					Retry
				</button>
			</div>
		{/if}
		{@render children()}
	</main>

	<footer class="border-t border-slate-200 bg-white text-xs text-slate-600">
		<div
			class="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 md:flex-row md:items-center md:justify-between"
		>
			<div class="space-y-1">
				<p class="font-semibold text-slate-800">
					CharityLens AU · Open-source under GPL v3 · Built for
					<a
						href="https://aossie.org/"
						target="_blank"
						rel="noreferrer"
						class="text-teal-800 underline hover:text-teal-950"
					>
						AOSSIE
					</a>
					(Australian Open Source Software Innovation and Education)
				</p>
				<p>
					Independent open-source tool. Not affiliated with or endorsed by ACNC, ABS, or the
					Australian Government. Informational aid only — not legal, tax, or audit advice.
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-3">
				<a href={resolve('/about')} class="underline hover:text-slate-900">About &amp; Credits</a>
				<a href={resolve('/privacy')} class="underline hover:text-slate-900">Privacy</a>
				<a href={resolve('/terms')} class="underline hover:text-slate-900">Terms</a>
				<button
					type="button"
					onclick={shareApp}
					class="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
				>
					{shareToast || 'Share'}
				</button>
				<a
					href="https://aossie.org/"
					target="_blank"
					rel="noreferrer"
					class="rounded-md bg-amber-500 px-2.5 py-1 font-semibold text-slate-950 hover:bg-amber-400"
				>
					Support AOSSIE
				</a>
			</div>
		</div>
	</footer>
</div>
