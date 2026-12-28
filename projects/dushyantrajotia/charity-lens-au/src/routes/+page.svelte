<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatAbn, isValidAbn, normalizeAbn } from '$lib/au/abn';
	import { SIZE_TIER_THRESHOLDS, getApplicableRules } from '$lib/au/compliance';
	import { interpretDecile } from '$lib/au/seifa';
	import type { AustralianState, CharityRecord, CharitySize } from '$lib/au/types';
	import { workspace } from '$lib/stores/workspace.svelte';

	let searchQuery = $state('');
	let stateFilter = $state<'ALL' | AustralianState>('ALL');
	let sizeFilter = $state<'ALL' | CharitySize>('ALL');

	let showCustomForm = $state(false);
	let customAbn = $state('');
	let customName = $state('');
	let customSize = $state<CharitySize>('Small');
	let customTown = $state('');
	let customState = $state<AustralianState>('NSW');
	let customPostcode = $state('');
	let customOverseas = $state(false);
	let customBrc = $state(false);
	let customError = $state('');

	const filteredCharities = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		const qDigits = normalizeAbn(searchQuery);
		return workspace.charities
			.filter((c) => {
				if (
					stateFilter !== 'ALL' &&
					c.state !== stateFilter &&
					!c.operatingStates.includes(stateFilter)
				) {
					return false;
				}
				if (sizeFilter !== 'ALL' && c.charitySize !== sizeFilter) {
					return false;
				}
				if (!q) return true;
				return (
					c.legalName.toLowerCase().includes(q) ||
					c.otherNames.toLowerCase().includes(q) ||
					c.townCity.toLowerCase().includes(q) ||
					c.postcode.includes(q) ||
					(qDigits.length >= 3 && c.abn.includes(qDigits))
				);
			})
			.slice(0, 30);
	});

	const abnCheckMessage = $derived.by(() => {
		const digits = normalizeAbn(searchQuery);
		if (digits.length !== 11) return null;
		return isValidAbn(digits)
			? { valid: true, text: `Valid ATO ABN checksum: ${formatAbn(digits)}` }
			: { valid: false, text: `Invalid ABN checksum (${formatAbn(digits)}) — check digits.` };
	});

	const applicableRules = $derived(getApplicableRules(workspace.activeCharity));
	const applicableRulesCount = $derived(applicableRules.length);
	const completedRulesCount = $derived.by(() => {
		const applicableIds = new Set(applicableRules.map((r) => r.id));
		return workspace.compliance.filter((c) => c.status === 'done' && applicableIds.has(c.ruleId))
			.length;
	});
	const totalVolunteerHours = $derived(workspace.volunteers.reduce((sum, v) => sum + v.hours, 0));

	async function saveCustomCharityProfile(e: Event) {
		e.preventDefault();
		customError = '';
		const cleanAbn = normalizeAbn(customAbn);
		if (!isValidAbn(cleanAbn)) {
			customError =
				'Please enter a valid 11-digit Australian Business Number (ATO checksum failed).';
			return;
		}
		if (!customName.trim()) {
			customError = 'Please enter the charity legal or group name.';
			return;
		}
		const record: CharityRecord = {
			abn: cleanAbn,
			legalName: customName.trim(),
			otherNames: '',
			charitySize: customSize,
			registrationDate: '',
			status: 'Local Workspace Profile',
			townCity: customTown.trim(),
			state: customState,
			postcode: customPostcode.trim(),
			website: '',
			operatingStates: [customState],
			operatesOverseas: customOverseas,
			isBasicReligiousCharity: customBrc,
			purposes: ['Community / Not-for-Profit Operations'],
			beneficiaries: ['General community in Australia'],
			pbi: false,
			hpc: false,
			lgaName: customTown.trim(),
			source: 'imported'
		};
		await workspace.upsertCustomCharity(record);
		showCustomForm = false;
		customAbn = '';
		customName = '';
		customTown = '';
		customPostcode = '';
		customOverseas = false;
		customBrc = false;
	}
</script>

<div class="space-y-6">
	<section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
		<div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
			<div class="max-w-2xl space-y-2">
				<span
					class="inline-block rounded-full bg-teal-50 px-3 py-0.5 text-xs font-semibold text-teal-900 ring-1 ring-teal-200"
				>
					Zero-Server · Local IndexedDB · ACNC + ABS SEIFA
				</span>
				<h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
					Australian Not-for-Profit Eligibility, Compliance &amp; Grant Workspace
				</h1>
				<p class="text-sm text-slate-600">
					Verify an ABN locally, review ACNC obligations tailored to your charity size tier, pair
					your postcode/LGA with ABS SEIFA socio-economic context, track volunteer hours and grant
					acquittals offline, and draft grounded grant responses using your own local or cloud AI.
				</p>
			</div>

			<div class="grid grid-cols-3 gap-2 text-center sm:gap-3">
				<div class="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
					<div class="text-lg font-bold text-slate-900">{workspace.charities.length}</div>
					<div class="text-[11px] text-slate-600">Indexed Charities</div>
				</div>
				<div class="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
					<div class="text-lg font-bold text-teal-800">
						{completedRulesCount}/{applicableRulesCount}
					</div>
					<div class="text-[11px] text-slate-600">Checks Done</div>
				</div>
				<div class="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
					<div class="text-lg font-bold text-slate-900">{totalVolunteerHours.toFixed(1)}h</div>
					<div class="text-[11px] text-slate-600">Volunteer Log</div>
				</div>
			</div>
		</div>
	</section>

	<div class="grid gap-6 lg:grid-cols-12">
		<section
			class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7"
		>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 class="text-lg font-semibold text-slate-900">1. Find or Select Charity Profile</h2>
					<p class="text-xs text-slate-600">
						Bundled with sample offline profiles. Import the full official ACNC CSV in
						<a href={resolve('/data')} class="font-medium text-teal-800 underline">Open Data</a>.
					</p>
				</div>
				<button
					type="button"
					onclick={() => (showCustomForm = !showCustomForm)}
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
				>
					{showCustomForm ? 'Close Form' : '+ Add / Verify ABN'}
				</button>
			</div>

			{#if showCustomForm}
				<form
					onsubmit={saveCustomCharityProfile}
					class="space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4 text-sm"
				>
					<h3 class="font-semibold text-slate-900">
						Add Local Charity Profile (Validates ABN Checksum)
					</h3>
					{#if customError}
						<p
							class="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800 ring-1 ring-red-200"
						>
							{customError}
						</p>
					{/if}
					<div class="grid gap-3 sm:grid-cols-2">
						<label class="block">
							<span class="text-xs font-medium text-slate-700">11-Digit ABN *</span>
							<input
								type="text"
								bind:value={customAbn}
								placeholder="e.g. 51 800 000 291"
								required
								class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
							/>
						</label>
						<label class="block">
							<span class="text-xs font-medium text-slate-700">ACNC Size Tier *</span>
							<select
								bind:value={customSize}
								class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
							>
								<option value="Small">Small (&lt; $500k revenue)</option>
								<option value="Medium">Medium ($500k–$3M)</option>
								<option value="Large">Large ($3M+)</option>
							</select>
						</label>
						<label class="block sm:col-span-2">
							<span class="text-xs font-medium text-slate-700">Legal / Group Name *</span>
							<input
								type="text"
								bind:value={customName}
								placeholder="e.g. Local Community Shed Inc."
								required
								class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
							/>
						</label>
						<label class="block">
							<span class="text-xs font-medium text-slate-700">Suburb / Town / LGA</span>
							<input
								type="text"
								bind:value={customTown}
								placeholder="e.g. Wagga Wagga"
								class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
							/>
						</label>
						<div class="grid grid-cols-2 gap-2">
							<label class="block">
								<span class="text-xs font-medium text-slate-700">State</span>
								<select
									bind:value={customState}
									class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
								>
									{#each ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'] as st (st)}
										<option value={st}>{st}</option>
									{/each}
								</select>
							</label>
							<label class="block">
								<span class="text-xs font-medium text-slate-700">Postcode</span>
								<input
									type="text"
									bind:value={customPostcode}
									placeholder="2650"
									maxlength="4"
									class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
								/>
							</label>
						</div>
					</div>
					<label class="flex items-center gap-2 text-xs text-slate-700">
						<input type="checkbox" bind:checked={customOverseas} />
						Operates or sends funds/volunteers outside Australia (External Conduct Standards apply)
					</label>
					<label class="flex items-center gap-2 text-xs text-slate-700">
						<input type="checkbox" bind:checked={customBrc} />
						Basic Religious Charity (exempt from ACNC Governance Standards &amp; financial reports)
					</label>
					<button
						type="submit"
						class="rounded-lg bg-teal-800 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-900"
					>
						Save to Local Workspace
					</button>
				</form>
			{/if}

			<div class="grid gap-2 sm:grid-cols-12">
				<input
					type="search"
					bind:value={searchQuery}
					placeholder="Search by ABN (11 digits), charity name, town, or postcode..."
					aria-label="Search charities"
					class="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-6"
				/>
				<select
					bind:value={stateFilter}
					aria-label="Filter by state"
					class="rounded-lg border border-slate-300 px-2.5 py-2 text-sm sm:col-span-3"
				>
					<option value="ALL">All States</option>
					{#each ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'] as st (st)}
						<option value={st}>{st}</option>
					{/each}
				</select>
				<select
					bind:value={sizeFilter}
					aria-label="Filter by charity size"
					class="rounded-lg border border-slate-300 px-2.5 py-2 text-sm sm:col-span-3"
				>
					<option value="ALL">All Sizes</option>
					<option value="Small">Small</option>
					<option value="Medium">Medium</option>
					<option value="Large">Large</option>
				</select>
			</div>

			{#if abnCheckMessage}
				<div
					class="rounded-lg px-3 py-2 text-xs font-medium {abnCheckMessage.valid
						? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200'
						: 'bg-red-50 text-red-900 ring-1 ring-red-200'}"
				>
					{abnCheckMessage.text}
				</div>
			{/if}

			<div class="max-h-96 space-y-2 overflow-y-auto pr-1">
				{#if filteredCharities.length === 0}
					<p class="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
						No matching charities found in your local IndexedDB store. Try clearing filters, adding
						a custom ABN, or importing the full ACNC CSV under Open Data.
					</p>
				{:else}
					{#each filteredCharities as c (c.abn)}
						<button
							type="button"
							onclick={() => workspace.selectCharity(c.abn)}
							class="w-full rounded-xl border p-3 text-left transition {workspace.activeCharity
								.abn === c.abn
								? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700'
								: 'border-slate-200 bg-white hover:bg-slate-50'}"
						>
							<div class="flex flex-wrap items-center justify-between gap-2">
								<span class="font-semibold text-slate-900">{c.legalName}</span>
								<span
									class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
								>
									{c.charitySize}
								</span>
							</div>
							<div class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
								<span>ABN: {formatAbn(c.abn)}</span>
								<span>{c.townCity}{c.state ? `, ${c.state}` : ''} {c.postcode}</span>
								<span class="text-slate-500">
									{c.source === 'seed' ? 'Sample Offline Snapshot' : 'Imported ACNC / Local'}
								</span>
							</div>
						</button>
					{/each}
				{/if}
			</div>
		</section>

		<aside class="space-y-4 lg:col-span-5">
			<div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
				<div class="flex items-start justify-between gap-2">
					<div>
						<span class="text-xs font-semibold tracking-wide text-teal-800 uppercase">
							Active Workspace Profile
						</span>
						<h2 class="mt-0.5 text-lg font-bold text-slate-900">
							{workspace.activeCharity.legalName}
						</h2>
						<p class="text-xs text-slate-600">
							ABN {formatAbn(workspace.activeCharity.abn)} · {workspace.activeCharity.townCity},
							{workspace.activeCharity.state}
							{workspace.activeCharity.postcode}
						</p>
					</div>
					<span class="rounded-full bg-teal-900 px-3 py-1 text-xs font-semibold text-white">
						{workspace.activeCharity.charitySize}
					</span>
				</div>

				<div class="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 ring-1 ring-slate-200">
					<p class="font-semibold text-slate-900">
						{SIZE_TIER_THRESHOLDS[workspace.activeCharity.charitySize].revenueLabel}
					</p>
					<p class="mt-1">
						{SIZE_TIER_THRESHOLDS[workspace.activeCharity.charitySize].aisRequirement}
					</p>
					<p class="mt-1 text-slate-600">
						{SIZE_TIER_THRESHOLDS[workspace.activeCharity.charitySize].financialReportRequirement}
					</p>
				</div>

				<div class="mt-3 flex flex-wrap gap-1.5 text-xs">
					{#if workspace.activeCharity.pbi}
						<span
							class="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 ring-1 ring-emerald-200"
						>
							PBI Flag
						</span>
					{/if}
					{#if workspace.activeCharity.hpc}
						<span
							class="rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-800 ring-1 ring-blue-200"
						>
							HPC Flag
						</span>
					{/if}
					{#each workspace.activeCharity.purposes as purpose (purpose)}
						<span class="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">{purpose}</span>
					{/each}
				</div>

				{#if workspace.activeCharity.beneficiaries.length > 0}
					<p class="mt-3 text-xs text-slate-600">
						<span class="font-semibold text-slate-800">Beneficiaries:</span>
						{workspace.activeCharity.beneficiaries.join(', ')}
					</p>
				{/if}
			</div>

			<div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
				<span class="text-xs font-semibold tracking-wide text-amber-800 uppercase">
					ABS SEIFA 2021 Local Context (I3)
				</span>
				{#if workspace.activeSeifa}
					<h3 class="mt-1 text-base font-bold text-slate-900">
						{workspace.activeSeifa.lgaName} LGA ({workspace.activeSeifa.state})
					</h3>
					<p class="mt-1 text-xs text-slate-600">
						{interpretDecile(workspace.activeSeifa.irsdDecile)}
					</p>
					<div class="mt-3 grid grid-cols-2 gap-2 text-xs">
						<div class="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200">
							<div class="text-slate-500">IRSD Score / Decile</div>
							<div class="mt-0.5 text-sm font-bold text-slate-900">
								{workspace.activeSeifa.irsdScore ?? 'N/A'} ·
								{workspace.activeSeifa.irsdDecile !== null
									? `Decile ${workspace.activeSeifa.irsdDecile}/10`
									: 'Unavailable'}
							</div>
						</div>
						<div class="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200">
							<div class="text-slate-500">IRSAD Score / Decile</div>
							<div class="mt-0.5 text-sm font-bold text-slate-900">
								{workspace.activeSeifa.irsadScore ?? 'N/A'} ·
								{workspace.activeSeifa.irsadDecile !== null
									? `Decile ${workspace.activeSeifa.irsadDecile}/10`
									: 'Unavailable'}
							</div>
						</div>
					</div>
				{:else}
					<p class="mt-2 text-xs text-slate-600">
						No local ABS SEIFA LGA record matched postcode {workspace.activeCharity.postcode ||
							'N/A'}. Import a regional ABS SEIFA CSV under Open Data to enrich grant needs
						statements.
					</p>
				{/if}
			</div>

			<div class="grid grid-cols-3 gap-2 text-center text-xs font-semibold">
				<a
					href={resolve('/compliance')}
					class="rounded-xl border border-slate-200 bg-white p-3 text-slate-800 hover:bg-slate-100"
				>
					Run Compliance Checklist &rarr;
				</a>
				<a
					href={resolve('/ledger')}
					class="rounded-xl border border-slate-200 bg-white p-3 text-slate-800 hover:bg-slate-100"
				>
					Open Grant &amp; Volunteer Ledger &rarr;
				</a>
				<a
					href={resolve('/draft')}
					class="rounded-xl border border-teal-700 bg-teal-900 p-3 text-white hover:bg-teal-950"
				>
					Draft with Local / BYOK AI &rarr;
				</a>
			</div>
		</aside>
	</div>
</div>
