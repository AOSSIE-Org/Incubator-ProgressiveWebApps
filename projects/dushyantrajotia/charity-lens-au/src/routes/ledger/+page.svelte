<script lang="ts">
	import type { AustralianState, DonationEntry, GrantEntry, VolunteerEntry } from '$lib/au/types';
	import { toCsv } from '$lib/storage/db';
	import { workspace } from '$lib/stores/workspace.svelte';

	function localTodayIso(): string {
		const d = new Date();
		const yyyy = d.getFullYear();
		const mm = String(d.getMonth() + 1).padStart(2, '0');
		const dd = String(d.getDate()).padStart(2, '0');
		return `${yyyy}-${mm}-${dd}`;
	}

	let activeTab = $state<'volunteers' | 'donations' | 'grants'>('grants');

	// Volunteer form state
	let volDate = $state(localTodayIso());
	let volName = $state('');
	let volRole = $state('Coordinator');
	let volProgram = $state('');
	let volHours = $state(2);
	let volNotes = $state('');

	// Donation form state
	let donDate = $state(localTodayIso());
	let donSource = $state('');
	let donKind = $state<DonationEntry['kind']>('cash');
	let donAmount = $state(100);
	let donReceipt = $state('');
	let donNotes = $state('');

	// Grant form state
	let grantTitle = $state('');
	let grantFunder = $state('');
	let grantJurisdiction = $state<GrantEntry['jurisdiction']>('Federal');
	let grantStatus = $state<GrantEntry['status']>('active');
	let grantDue = $state('');
	let grantAcquittal = $state('');
	let grantRequested = $state(5000);
	let grantAwarded = $state(5000);
	let grantSpent = $state(0);
	let grantNotes = $state('');

	const totalVolunteerHours = $derived(workspace.volunteers.reduce((sum, v) => sum + v.hours, 0));
	const totalDonations = $derived(workspace.donations.reduce((sum, d) => sum + d.amountAud, 0));
	const totalAwarded = $derived(workspace.grants.reduce((sum, g) => sum + g.awardedAud, 0));
	const totalSpent = $derived(workspace.grants.reduce((sum, g) => sum + g.spentAud, 0));

	function downloadText(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
		const blob = new Blob([content], { type: mime });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		a.click();
		URL.revokeObjectURL(url);
	}

	async function submitVolunteer(e: Event) {
		e.preventDefault();
		if (!volName.trim()) return;
		const entry: Omit<VolunteerEntry, 'charityAbn'> = {
			id: crypto.randomUUID(),
			date: volDate,
			volunteerName: volName.trim(),
			role: volRole.trim() || 'Volunteer',
			program: volProgram.trim() || 'General',
			hours: Number(volHours) || 0,
			notes: volNotes.trim()
		};
		await workspace.addVolunteer(entry);
		volName = '';
		volProgram = '';
		volNotes = '';
	}

	async function submitDonation(e: Event) {
		e.preventDefault();
		if (!donSource.trim()) return;
		const entry: Omit<DonationEntry, 'charityAbn'> = {
			id: crypto.randomUUID(),
			date: donDate,
			donorOrSource: donSource.trim(),
			kind: donKind,
			amountAud: Number(donAmount) || 0,
			receiptRef: donReceipt.trim(),
			notes: donNotes.trim()
		};
		await workspace.addDonation(entry);
		donSource = '';
		donReceipt = '';
		donNotes = '';
	}

	async function submitGrant(e: Event) {
		e.preventDefault();
		if (!grantTitle.trim()) return;
		const entry: Omit<GrantEntry, 'charityAbn'> = {
			id: crypto.randomUUID(),
			title: grantTitle.trim(),
			funder: grantFunder.trim() || 'Unspecified Funder',
			jurisdiction: grantJurisdiction,
			status: grantStatus,
			dueDate: grantDue,
			acquittalDate: grantAcquittal,
			requestedAud: Number(grantRequested) || 0,
			awardedAud: Number(grantAwarded) || 0,
			spentAud: Number(grantSpent) || 0,
			evidenceNotes: grantNotes.trim()
		};
		await workspace.addGrant(entry);
		grantTitle = '';
		grantFunder = '';
		grantNotes = '';
	}

	function exportCurrentCsv() {
		if (activeTab === 'volunteers') {
			const csv = toCsv(
				['Date', 'Volunteer', 'Role', 'Program', 'Hours', 'Notes'],
				workspace.volunteers.map((v) => [
					v.date,
					v.volunteerName,
					v.role,
					v.program,
					v.hours,
					v.notes
				])
			);
			downloadText('charitylens-volunteers.csv', csv);
		} else if (activeTab === 'donations') {
			const csv = toCsv(
				['Date', 'Donor/Source', 'Kind', 'Amount (AUD)', 'Receipt Ref', 'Notes'],
				workspace.donations.map((d) => [
					d.date,
					d.donorOrSource,
					d.kind,
					d.amountAud,
					d.receiptRef,
					d.notes
				])
			);
			downloadText('charitylens-donations.csv', csv);
		} else {
			const csv = toCsv(
				[
					'Title',
					'Funder',
					'Jurisdiction',
					'Status',
					'Due Date',
					'Acquittal Date',
					'Requested AUD',
					'Awarded AUD',
					'Spent AUD',
					'Evidence Notes'
				],
				workspace.grants.map((g) => [
					g.title,
					g.funder,
					g.jurisdiction,
					g.status,
					g.dueDate,
					g.acquittalDate,
					g.requestedAud,
					g.awardedAud,
					g.spentAud,
					g.evidenceNotes
				])
			);
			downloadText('charitylens-grants-acquittal.csv', csv);
		}
	}

	const jurisdictions: ('Federal' | AustralianState | 'Philanthropic' | 'Local Council')[] = [
		'Federal',
		'NSW',
		'VIC',
		'QLD',
		'WA',
		'SA',
		'TAS',
		'ACT',
		'NT',
		'Philanthropic',
		'Local Council'
	];
</script>

<div class="space-y-6">
	<section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
		<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<h1 class="text-xl font-bold text-slate-900">
					Offline Volunteer, Donation &amp; Grant Acquittal Ledger
				</h1>
				<p class="mt-1 text-xs text-slate-600">
					Stored locally in your browser’s IndexedDB for {workspace.activeCharity.legalName}. Export
					CSV or print PDF anytime for treasurers and acquittals.
				</p>
			</div>

			<div class="no-print flex flex-wrap gap-2">
				<button
					type="button"
					onclick={exportCurrentCsv}
					class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
				>
					Export Tab CSV
				</button>
				<button
					type="button"
					onclick={() => window.print()}
					class="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
				>
					Print / Save PDF
				</button>
			</div>
		</div>

		<div class="mt-4 grid gap-3 sm:grid-cols-3">
			<div class="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
				<div class="text-xs text-slate-600">Volunteer Hours Logged</div>
				<div class="mt-0.5 text-lg font-bold text-slate-900">
					{totalVolunteerHours.toFixed(1)} hrs ({workspace.volunteers.length} entries)
				</div>
			</div>
			<div class="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
				<div class="text-xs text-slate-600">Donations &amp; Receipts</div>
				<div class="mt-0.5 text-lg font-bold text-slate-900">
					${totalDonations.toFixed(2)} AUD ({workspace.donations.length} entries)
				</div>
			</div>
			<div class="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
				<div class="text-xs text-slate-600">Grant Spend vs Awarded</div>
				<div class="mt-0.5 text-lg font-bold text-teal-800">
					${totalSpent.toFixed(2)} / ${totalAwarded.toFixed(2)} AUD
				</div>
			</div>
		</div>
	</section>

	<div class="no-print flex gap-2">
		<button
			type="button"
			onclick={() => (activeTab = 'grants')}
			class="rounded-lg px-3.5 py-2 text-xs font-semibold {activeTab === 'grants'
				? 'bg-teal-900 text-white'
				: 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'}"
		>
			Grants &amp; Acquittals ({workspace.grants.length})
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'volunteers')}
			class="rounded-lg px-3.5 py-2 text-xs font-semibold {activeTab === 'volunteers'
				? 'bg-teal-900 text-white'
				: 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'}"
		>
			Volunteer Hours ({workspace.volunteers.length})
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'donations')}
			class="rounded-lg px-3.5 py-2 text-xs font-semibold {activeTab === 'donations'
				? 'bg-teal-900 text-white'
				: 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'}"
		>
			Donations &amp; Receipts ({workspace.donations.length})
		</button>
	</div>

	{#if activeTab === 'grants'}
		<section class="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
			<h2 class="text-sm font-bold text-slate-900">Add Grant / Acquittal Record</h2>
			<form onsubmit={submitGrant} class="mt-3 grid gap-3 sm:grid-cols-4">
				<input
					type="text"
					bind:value={grantTitle}
					placeholder="Grant title *"
					required
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm sm:col-span-2"
				/>
				<input
					type="text"
					bind:value={grantFunder}
					placeholder="Funder (e.g. Local Council)"
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
				/>
				<select
					bind:value={grantJurisdiction}
					class="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
				>
					{#each jurisdictions as j (j)}
						<option value={j}>{j}</option>
					{/each}
				</select>
				<label class="text-xs text-slate-600">
					Status
					<select
						bind:value={grantStatus}
						class="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
					>
						<option value="drafting">Drafting</option>
						<option value="submitted">Submitted</option>
						<option value="active">Active</option>
						<option value="acquitted">Acquitted</option>
					</select>
				</label>
				<label class="text-xs text-slate-600">
					Requested (AUD)
					<input
						type="number"
						min="0"
						step="0.01"
						bind:value={grantRequested}
						class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
					/>
				</label>
				<label class="text-xs text-slate-600">
					Awarded (AUD)
					<input
						type="number"
						min="0"
						step="0.01"
						bind:value={grantAwarded}
						class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
					/>
				</label>
				<label class="text-xs text-slate-600">
					Spent to Date (AUD)
					<input
						type="number"
						min="0"
						step="0.01"
						bind:value={grantSpent}
						class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
					/>
				</label>
				<label class="text-xs text-slate-600">
					Application Due
					<input
						type="date"
						bind:value={grantDue}
						class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
					/>
				</label>
				<label class="text-xs text-slate-600">
					Acquittal Due
					<input
						type="date"
						bind:value={grantAcquittal}
						class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
					/>
				</label>
				<input
					type="text"
					bind:value={grantNotes}
					placeholder="Acquittal evidence / invoice refs"
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm sm:col-span-2"
				/>
				<button
					type="submit"
					class="rounded-lg bg-teal-800 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-900 sm:col-span-4 sm:w-fit"
				>
					Save Grant Record
				</button>
			</form>
		</section>

		<div class="space-y-3">
			{#if workspace.grants.length === 0}
				<p class="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
					No grants logged yet. Add one above to track budget vs. actual spend and acquittal dates.
				</p>
			{:else}
				{#each workspace.grants as g (g.id)}
					<div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
						<div class="flex flex-wrap items-start justify-between gap-2">
							<div>
								<h3 class="font-bold text-slate-900">{g.title}</h3>
								<p class="text-xs text-slate-600">
									{g.funder} · {g.jurisdiction} · Status: <strong>{g.status}</strong>
									{#if g.acquittalDate}
										· Acquittal due: {g.acquittalDate}
									{/if}
								</p>
							</div>
							<button
								type="button"
								onclick={() => workspace.removeGrant(g.id)}
								class="no-print text-xs font-medium text-red-700 hover:underline"
							>
								Delete
							</button>
						</div>
						<div class="mt-2 flex flex-wrap gap-4 text-xs text-slate-700">
							<span>Requested: ${g.requestedAud.toFixed(2)}</span>
							<span>Awarded: ${g.awardedAud.toFixed(2)}</span>
							<span>Spent: ${g.spentAud.toFixed(2)}</span>
							<span>Remaining: ${(g.awardedAud - g.spentAud).toFixed(2)}</span>
						</div>
						{#if g.evidenceNotes}
							<p class="mt-2 text-xs text-slate-600">Evidence: {g.evidenceNotes}</p>
						{/if}
					</div>
				{/each}
			{/if}
		</div>
	{:else if activeTab === 'volunteers'}
		<section class="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
			<h2 class="text-sm font-bold text-slate-900">Log Volunteer Contribution</h2>
			<form onsubmit={submitVolunteer} class="mt-3 grid gap-3 sm:grid-cols-5">
				<input
					type="date"
					bind:value={volDate}
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
				/>
				<input
					type="text"
					bind:value={volName}
					placeholder="Volunteer name *"
					required
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
				/>
				<input
					type="text"
					bind:value={volRole}
					placeholder="Role"
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
				/>
				<input
					type="text"
					bind:value={volProgram}
					placeholder="Program / event"
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
				/>
				<input
					type="number"
					min="0.25"
					step="0.25"
					bind:value={volHours}
					placeholder="Hours"
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
				/>
				<input
					type="text"
					bind:value={volNotes}
					placeholder="Optional notes"
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm sm:col-span-4"
				/>
				<button
					type="submit"
					class="rounded-lg bg-teal-800 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-900"
				>
					Add Hours
				</button>
			</form>
		</section>

		<div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
			<table class="w-full text-left text-xs">
				<thead class="border-b border-slate-200 bg-slate-50 text-slate-600">
					<tr>
						<th class="px-4 py-2.5">Date</th>
						<th class="px-4 py-2.5">Volunteer</th>
						<th class="px-4 py-2.5">Role</th>
						<th class="px-4 py-2.5">Program</th>
						<th class="px-4 py-2.5">Hours</th>
						<th class="no-print px-4 py-2.5"></th>
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-100">
					{#if workspace.volunteers.length === 0}
						<tr>
							<td colspan="6" class="px-4 py-4 text-slate-500">No volunteer hours logged yet.</td>
						</tr>
					{:else}
						{#each workspace.volunteers as v (v.id)}
							<tr>
								<td class="px-4 py-2.5">{v.date}</td>
								<td class="px-4 py-2.5 font-medium text-slate-900">{v.volunteerName}</td>
								<td class="px-4 py-2.5">{v.role}</td>
								<td class="px-4 py-2.5">{v.program}</td>
								<td class="px-4 py-2.5 font-semibold">{v.hours}h</td>
								<td class="no-print px-4 py-2.5 text-right">
									<button
										type="button"
										onclick={() => workspace.removeVolunteer(v.id)}
										class="text-red-700 hover:underline"
									>
										Remove
									</button>
								</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
	{:else}
		<section class="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
			<h2 class="text-sm font-bold text-slate-900">Log Donation / Receipt</h2>
			<form onsubmit={submitDonation} class="mt-3 grid gap-3 sm:grid-cols-5">
				<input
					type="date"
					bind:value={donDate}
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
				/>
				<input
					type="text"
					bind:value={donSource}
					placeholder="Donor / source *"
					required
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
				/>
				<select
					bind:value={donKind}
					class="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
				>
					<option value="cash">Cash Donation</option>
					<option value="in_kind">In-Kind Goods/Time</option>
					<option value="grant_receipt">Grant Installment</option>
				</select>
				<input
					type="number"
					min="0"
					step="0.01"
					bind:value={donAmount}
					placeholder="AUD"
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
				/>
				<input
					type="text"
					bind:value={donReceipt}
					placeholder="Receipt #"
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
				/>
				<input
					type="text"
					bind:value={donNotes}
					placeholder="Notes / restriction"
					class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm sm:col-span-4"
				/>
				<button
					type="submit"
					class="rounded-lg bg-teal-800 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-900"
				>
					Add Receipt
				</button>
			</form>
		</section>

		<div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
			<table class="w-full text-left text-xs">
				<thead class="border-b border-slate-200 bg-slate-50 text-slate-600">
					<tr>
						<th class="px-4 py-2.5">Date</th>
						<th class="px-4 py-2.5">Source</th>
						<th class="px-4 py-2.5">Type</th>
						<th class="px-4 py-2.5">Amount</th>
						<th class="px-4 py-2.5">Receipt</th>
						<th class="no-print px-4 py-2.5"></th>
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-100">
					{#if workspace.donations.length === 0}
						<tr>
							<td colspan="6" class="px-4 py-4 text-slate-500">
								No donations or receipts logged yet.
							</td>
						</tr>
					{:else}
						{#each workspace.donations as d (d.id)}
							<tr>
								<td class="px-4 py-2.5">{d.date}</td>
								<td class="px-4 py-2.5 font-medium text-slate-900">{d.donorOrSource}</td>
								<td class="px-4 py-2.5">{d.kind}</td>
								<td class="px-4 py-2.5 font-semibold">${d.amountAud.toFixed(2)}</td>
								<td class="px-4 py-2.5">{d.receiptRef || '—'}</td>
								<td class="no-print px-4 py-2.5 text-right">
									<button
										type="button"
										onclick={() => workspace.removeDonation(d.id)}
										class="text-red-700 hover:underline"
									>
										Remove
									</button>
								</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
	{/if}
</div>
