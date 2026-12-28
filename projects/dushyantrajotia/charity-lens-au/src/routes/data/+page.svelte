<script lang="ts">
	import { parseAcncCsv } from '$lib/au/csv-importer';
	import { buildSampleAcncCsv, buildSampleSeifaCsv } from '$lib/au/sample-csv';
	import { SEED_CHARITIES, SEED_SEIFA } from '$lib/au/seed-data';
	import { parseSeifaCsv } from '$lib/au/seifa';
	import {
		exportWorkspaceBackup,
		importWorkspaceBackup,
		replaceImportedCharities,
		replaceSeifaRecords
	} from '$lib/storage/db';
	import { workspace } from '$lib/stores/workspace.svelte';

	let acncStatus = $state('');
	let seifaStatus = $state('');
	let backupStatus = $state('');
	let busy = $state(false);
	let restoreInput = $state<HTMLInputElement | null>(null);

	async function handleAcncFile(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		busy = true;
		acncStatus = `Reading ${file.name}...`;
		try {
			const text = await file.text();
			const parsed = parseAcncCsv(text);
			if (parsed.records.length === 0) {
				acncStatus =
					'No valid charity rows found. Check that the CSV contains ABN and Charity_Legal_Name headers.';
			} else {
				await replaceImportedCharities(parsed.records);
				await workspace.reloadFromDb();
				acncStatus = `Indexed ${parsed.records.length.toLocaleString()} ACNC charities locally in IndexedDB (skipped ${parsed.skippedRows} rows).`;
			}
		} catch (err) {
			acncStatus = `Import failed: ${err instanceof Error ? err.message : String(err)}`;
		} finally {
			busy = false;
			input.value = '';
		}
	}

	async function handleSeifaFile(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		busy = true;
		seifaStatus = `Reading ${file.name}...`;
		try {
			const text = await file.text();
			const records = parseSeifaCsv(text);
			if (records.length === 0) {
				seifaStatus = 'No LGA rows matched expected LGA_Code / LGA_Name headers.';
			} else {
				await replaceSeifaRecords(records);
				await workspace.reloadFromDb();
				seifaStatus = `Indexed ${records.length.toLocaleString()} ABS SEIFA LGA records locally.`;
			}
		} catch (err) {
			seifaStatus = `SEIFA import failed: ${err instanceof Error ? err.message : String(err)}`;
		} finally {
			busy = false;
			input.value = '';
		}
	}

	async function resetToSampleData() {
		busy = true;
		try {
			await replaceImportedCharities(SEED_CHARITIES);
			await replaceSeifaRecords(SEED_SEIFA);
			await workspace.reloadFromDb();
			acncStatus = 'Restored built-in offline sample dataset.';
			seifaStatus = '';
		} finally {
			busy = false;
		}
	}

	function downloadCsvFile(filename: string, content: string) {
		const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		a.click();
		URL.revokeObjectURL(url);
	}

	async function loadDemoWorkspace() {
		busy = true;
		try {
			await workspace.loadDemoScenario();
			backupStatus = 'Loaded demo volunteer, donation, grant, and compliance scenario.';
		} finally {
			busy = false;
		}
	}

	async function downloadWorkspaceJson() {
		const backup = await exportWorkspaceBackup();
		const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `charitylens-au-backup-${new Date().toISOString().slice(0, 10)}.json`;
		a.click();
		URL.revokeObjectURL(url);
		backupStatus = 'Exported workspace JSON backup.';
	}

	async function restoreWorkspaceJson(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file || busy) return;

		busy = true;
		try {
			const parsed: unknown = JSON.parse(await file.text());
			await importWorkspaceBackup(parsed);
			await workspace.reloadFromDb();
			backupStatus = 'Workspace JSON backup restored into IndexedDB.';
		} catch (err) {
			backupStatus = `Restore failed: ${err instanceof Error ? err.message : String(err)}`;
		} finally {
			busy = false;
			input.value = '';
		}
	}
</script>

<div class="space-y-6">
	<section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
		<h1 class="text-xl font-bold text-slate-900">
			Open Data Importer &amp; Local Workspace Backup (I3 + I4)
		</h1>
		<p class="mt-1 text-xs text-slate-600">
			To keep the static PWA bundle lightweight and completely server-free, CharityLens AU ships
			with a compact sample snapshot ({SEED_CHARITIES.length} charities, {SEED_SEIFA.length} LGAs) and
			lets you index the full official ACNC &amp; ABS datasets directly inside your browser’s IndexedDB.
		</p>
		<div
			class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
		>
			<strong>Portal notice (late Dec 2026 – 4 Jan 2027):</strong> Both <code>data.gov.au</code> and
			<code>abs.gov.au</code> are undergoing scheduled precautionary maintenance until
			<strong>9am 4 January 2027 AEDT</strong>. You can still test the full CSV import pipeline
			offline right now using the sample CSV downloads below, or inspect live records on
			<a
				href="https://www.acnc.gov.au/charity/charities"
				target="_blank"
				rel="noreferrer"
				class="font-medium underline"
			>
				ACNC Charity Search
			</a>
			and
			<a
				href="https://publicdata.au/"
				target="_blank"
				rel="noreferrer"
				class="font-medium underline"
			>
				publicdata.au
			</a>.
		</div>
	</section>

	<div class="grid gap-6 md:grid-cols-2">
		<section class="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
			<h2 class="text-sm font-bold text-slate-900">1. Import Official ACNC Charity Register CSV</h2>
			<p class="text-xs text-slate-600">
				Download <code>datadotgov_main.csv</code> (~15 MB, updated weekly under CC BY 3.0 AU) from
				<a
					href="https://data.gov.au/data/dataset/acnc-register"
					target="_blank"
					rel="noreferrer"
					class="font-medium text-teal-800 underline"
				>
					data.gov.au ACNC Register
				</a>
				and load it here — nothing leaves your device.
			</p>
			<button
				type="button"
				onclick={() => downloadCsvFile('sample-acnc-register.csv', buildSampleAcncCsv())}
				class="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
			>
				Download Sample ACNC CSV (for offline testing)
			</button>
			<input
				type="file"
				accept=".csv,text/csv"
				disabled={busy}
				onchange={handleAcncFile}
				class="block w-full text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-900 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-teal-950"
			/>
			{#if acncStatus}
				<p class="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-800 ring-1 ring-slate-200">
					{acncStatus}
				</p>
			{/if}
		</section>

		<section class="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
			<h2 class="text-sm font-bold text-slate-900">2. Import ABS SEIFA LGA CSV (Optional)</h2>
			<p class="text-xs text-slate-600">
				Load a CSV containing ABS SEIFA 2021 LGA columns (<code>LGA_CODE_2021</code>,
				<code>LGA_NAME_2021</code>, <code>IRSD_Score</code>, <code>IRSD_Decile</code>,
				<code>IRSAD_Score</code>, <code>IRSAD_Decile</code>; CC BY 4.0).
			</p>
			<button
				type="button"
				onclick={() => downloadCsvFile('sample-abs-seifa-lga.csv', buildSampleSeifaCsv())}
				class="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
			>
				Download Sample SEIFA CSV (for offline testing)
			</button>
			<input
				type="file"
				accept=".csv,text/csv"
				disabled={busy}
				onchange={handleSeifaFile}
				class="block w-full text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-900"
			/>
			{#if seifaStatus}
				<p class="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-800 ring-1 ring-slate-200">
					{seifaStatus}
				</p>
			{/if}
		</section>
	</div>

	<section class="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
		<h2 class="text-sm font-bold text-slate-900">3. Own Your Data: Export / Restore / Reset</h2>
		<p class="text-xs text-slate-600">
			Back up your compliance notes, volunteer hours, donations, and grant acquittals as portable
			JSON to share with an incoming volunteer treasurer.
		</p>
		<div class="flex flex-wrap items-center gap-3">
			<button
				type="button"
				disabled={busy}
				onclick={loadDemoWorkspace}
				class="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
			>
				Load Demo Ledger &amp; Grants
			</button>
			<button
				type="button"
				onclick={downloadWorkspaceJson}
				class="rounded-lg bg-teal-800 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-900"
			>
				Export Workspace JSON
			</button>
			<button
				type="button"
				disabled={busy}
				onclick={() => restoreInput?.click()}
				class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
			>
				Restore Workspace JSON
			</button>
			<input
				bind:this={restoreInput}
				type="file"
				accept=".json,application/json"
				disabled={busy}
				onchange={restoreWorkspaceJson}
				class="sr-only"
				tabindex="-1"
			/>
			<button
				type="button"
				disabled={busy}
				onclick={resetToSampleData}
				class="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
			>
				Reset Open Data to Sample Snapshot
			</button>
		</div>
		{#if backupStatus}
			<p class="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-800 ring-1 ring-slate-200">
				{backupStatus}
			</p>
		{/if}
	</section>
</div>
