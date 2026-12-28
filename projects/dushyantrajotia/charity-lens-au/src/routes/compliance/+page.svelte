<script lang="ts">
	import { formatAbn } from '$lib/au/abn';
	import { SIZE_TIER_THRESHOLDS, getApplicableRules } from '$lib/au/compliance';
	import type { ComplianceStatus } from '$lib/au/types';
	import { workspace } from '$lib/stores/workspace.svelte';

	const rules = $derived(getApplicableRules(workspace.activeCharity));
	const tier = $derived(SIZE_TIER_THRESHOLDS[workspace.activeCharity.charitySize]);

	let pendingEdits = $state<Record<string, { status: ComplianceStatus; evidenceNote: string }>>({});
	let saveErrors = $state<Record<string, string>>({});

	function getStateForRule(ruleId: string) {
		const pending = pendingEdits[ruleId];
		if (pending) return pending;
		const saved = workspace.compliance.find((c) => c.ruleId === ruleId);
		return {
			status: saved?.status ?? 'todo',
			evidenceNote: saved?.evidenceNote ?? ''
		};
	}

	const doneCount = $derived(rules.filter((r) => getStateForRule(r.id).status === 'done').length);

	async function persistRule(ruleId: string, status: ComplianceStatus, evidenceNote: string) {
		pendingEdits = { ...pendingEdits, [ruleId]: { status, evidenceNote } };
		const nextErrors = { ...saveErrors };
		delete nextErrors[ruleId];
		saveErrors = nextErrors;

		try {
			await workspace.setCompliance(ruleId, status, evidenceNote);
			const nextPending = { ...pendingEdits };
			delete nextPending[ruleId];
			pendingEdits = nextPending;
		} catch (err) {
			saveErrors = {
				...saveErrors,
				[ruleId]: err instanceof Error ? err.message : 'Failed to save to IndexedDB. Click Retry.'
			};
		}
	}

	async function toggleBrc(e: Event) {
		const checked = (e.target as HTMLInputElement).checked;
		await workspace.upsertCustomCharity({
			...workspace.activeCharity,
			isBasicReligiousCharity: checked
		});
	}

	function printCompliancePack() {
		window.print();
	}
</script>

<div class="space-y-6">
	<section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
		<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<h1 class="text-xl font-bold text-slate-900">ACNC Compliance &amp; Governance Checklist</h1>
				<p class="mt-1 text-xs text-slate-600">
					Tailored deterministically for
					<strong class="text-slate-900">{workspace.activeCharity.legalName}</strong>
					(ABN {formatAbn(workspace.activeCharity.abn)}) · Size tier:
					<strong class="text-teal-800">{workspace.activeCharity.charitySize}</strong>
				</p>
			</div>

			<div class="no-print flex items-center gap-2">
				<span
					class="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900 ring-1 ring-teal-200"
				>
					{doneCount} / {rules.length} Completed
				</span>
				<button
					type="button"
					onclick={printCompliancePack}
					class="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
				>
					Print / Save PDF
				</button>
			</div>
		</div>

		<div class="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700 ring-1 ring-slate-200">
			<p class="font-semibold text-slate-900">{tier.revenueLabel}</p>
			<p class="mt-1">{tier.aisRequirement}</p>
			<p class="mt-0.5 text-slate-600">{tier.financialReportRequirement}</p>
			<label class="no-print mt-2.5 flex items-center gap-2 text-xs font-medium text-slate-800">
				<input
					type="checkbox"
					checked={Boolean(workspace.activeCharity.isBasicReligiousCharity)}
					onchange={toggleBrc}
				/>
				Basic Religious Charity (exempt from ACNC Governance Standards &amp; annual financial reports;
				AIS still required)
			</label>
		</div>
	</section>

	<div class="space-y-3">
		{#each rules as rule (rule.id)}
			<article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
				<div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
					<div class="space-y-1">
						<div class="flex flex-wrap items-center gap-2">
							<span
								class="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 uppercase"
							>
								{rule.category}
							</span>
							<h2 class="text-sm font-bold text-slate-900">{rule.title}</h2>
						</div>
						<p class="text-xs leading-relaxed text-slate-600">{rule.summary}</p>
						<p class="no-print text-[11px]">
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
							<a
								href={rule.referenceUrl}
								target="_blank"
								rel="external noreferrer"
								class="font-medium text-teal-800 underline hover:text-teal-950"
							>
								Official guidance: {rule.referenceLabel} &nearr;
							</a>
						</p>
					</div>

					<select
						aria-label={`Status for ${rule.title}`}
						value={getStateForRule(rule.id).status}
						onchange={(e) =>
							persistRule(
								rule.id,
								(e.target as HTMLSelectElement).value as ComplianceStatus,
								getStateForRule(rule.id).evidenceNote
							)}
						class="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
					>
						<option value="todo">To Do</option>
						<option value="in_progress">In Progress</option>
						<option value="done">Done</option>
						<option value="not_applicable">Not Applicable</option>
					</select>
				</div>

				<div class="mt-3">
					<label class="block">
						<span class="text-[11px] font-medium text-slate-600">
							Local Evidence / Minutes Reference (saved offline in IndexedDB)
						</span>
						<input
							type="text"
							value={getStateForRule(rule.id).evidenceNote}
							oninput={(e) => {
								pendingEdits = {
									...pendingEdits,
									[rule.id]: {
										status: getStateForRule(rule.id).status,
										evidenceNote: (e.target as HTMLInputElement).value
									}
								};
							}}
							onchange={(e) =>
								persistRule(
									rule.id,
									getStateForRule(rule.id).status,
									(e.target as HTMLInputElement).value
								)}
							placeholder="e.g. Board minutes 2026-08-12 item 4; receipt folder #2026"
							class="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
						/>
					</label>
					{#if saveErrors[rule.id]}
						<div
							role="alert"
							class="mt-2 flex items-center justify-between gap-2 rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-800 ring-1 ring-red-200"
						>
							<span>Unsaved: {saveErrors[rule.id]}</span>
							<button
								type="button"
								onclick={() =>
									persistRule(
										rule.id,
										getStateForRule(rule.id).status,
										getStateForRule(rule.id).evidenceNote
									)}
								class="rounded bg-red-800 px-2 py-0.5 font-semibold text-white hover:bg-red-900"
							>
								Retry
							</button>
						</div>
					{/if}
				</div>
			</article>
		{/each}
	</div>
</div>
