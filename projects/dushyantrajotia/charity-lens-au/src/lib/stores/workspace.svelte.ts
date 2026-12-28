import { DEMO_COMPLIANCE, DEMO_DONATIONS, DEMO_GRANTS, DEMO_VOLUNTEERS } from '../au/sample-csv';
import { matchSeifaForCharity } from '../au/seifa';
import { SEED_CHARITIES, SEED_SEIFA } from '../au/seed-data';
import type {
	AiSettings,
	CharityRecord,
	ComplianceCheckState,
	ComplianceStatus,
	DonationEntry,
	GrantEntry,
	SeifaLgaRecord,
	VolunteerEntry
} from '../au/types';
import {
	DEFAULT_AI_SETTINGS,
	deleteDonation,
	deleteGrant,
	deleteVolunteer,
	getActiveAbn,
	listCharities,
	listComplianceStates,
	listDonations,
	listGrants,
	listSeifa,
	listVolunteers,
	loadAiSettings,
	saveAiSettings,
	saveCharity,
	saveComplianceState,
	saveDonation,
	saveGrant,
	saveVolunteer,
	setActiveAbn
} from '../storage/db';

class WorkspaceStore {
	ready = $state(false);
	initError = $state<string | null>(null);
	charities = $state<CharityRecord[]>(SEED_CHARITIES);
	seifa = $state<SeifaLgaRecord[]>(SEED_SEIFA);
	activeAbn = $state<string>(SEED_CHARITIES[0].abn);
	allCompliance = $state<ComplianceCheckState[]>([]);
	allVolunteers = $state<VolunteerEntry[]>([]);
	allDonations = $state<DonationEntry[]>([]);
	allGrants = $state<GrantEntry[]>([]);
	aiSettings = $state<AiSettings>({
		...DEFAULT_AI_SETTINGS,
		cloudKeys: { ...DEFAULT_AI_SETTINGS.cloudKeys }
	});

	activeCharity = $derived.by(
		() =>
			this.charities.find((c) => c.abn === this.activeAbn) ?? this.charities[0] ?? SEED_CHARITIES[0]
	);

	activeSeifa = $derived.by(() =>
		matchSeifaForCharity(
			this.activeCharity.postcode,
			this.activeCharity.lgaName,
			this.activeCharity.townCity,
			this.seifa
		)
	);

	compliance = $derived.by(() =>
		this.allCompliance.filter((c) => c.charityAbn === this.activeCharity.abn)
	);

	volunteers = $derived.by(() =>
		this.allVolunteers.filter((v) => v.charityAbn === this.activeCharity.abn)
	);

	donations = $derived.by(() =>
		this.allDonations.filter((d) => d.charityAbn === this.activeCharity.abn)
	);

	grants = $derived.by(() => this.allGrants.filter((g) => g.charityAbn === this.activeCharity.abn));

	async init(): Promise<void> {
		if (this.ready || typeof window === 'undefined') return;
		this.initError = null;
		try {
			const [charities, seifa, compliance, volunteers, donations, grants] = await Promise.all([
				listCharities(),
				listSeifa(),
				listComplianceStates(),
				listVolunteers(),
				listDonations(),
				listGrants()
			]);
			this.charities = charities;
			this.seifa = seifa;
			this.aiSettings = loadAiSettings();

			const savedAbn = getActiveAbn();
			if (savedAbn && charities.some((c) => c.abn === savedAbn)) {
				this.activeAbn = savedAbn;
			} else if (charities[0]) {
				this.selectCharity(charities[0].abn);
			}

			const targetAbn = this.activeCharity.abn;
			this.allCompliance = compliance.map((c) => ({
				...c,
				charityAbn: c.charityAbn || targetAbn,
				id: c.id || `${c.charityAbn || targetAbn}:${c.ruleId}`
			}));
			this.allVolunteers = volunteers.map((v) => ({
				...v,
				charityAbn: v.charityAbn || targetAbn
			}));
			this.allDonations = donations.map((d) => ({
				...d,
				charityAbn: d.charityAbn || targetAbn
			}));
			this.allGrants = grants.map((g) => ({
				...g,
				charityAbn: g.charityAbn || targetAbn
			}));
			this.ready = true;
		} catch (err) {
			this.initError =
				err instanceof Error ? err.message : 'Failed to load local IndexedDB workspace.';
			throw err;
		}
	}

	async reloadFromDb(): Promise<void> {
		this.ready = false;
		await this.init();
	}

	selectCharity(abn: string): void {
		this.activeAbn = abn;
		setActiveAbn(abn);
	}

	async upsertCustomCharity(record: CharityRecord): Promise<void> {
		await saveCharity(record);
		const idx = this.charities.findIndex((c) => c.abn === record.abn);
		if (idx >= 0) {
			this.charities[idx] = record;
		} else {
			this.charities = [record, ...this.charities];
		}
		this.selectCharity(record.abn);
	}

	async setCompliance(
		ruleId: string,
		status: ComplianceStatus,
		evidenceNote: string
	): Promise<void> {
		const charityAbn = this.activeCharity.abn;
		const id = `${charityAbn}:${ruleId}`;
		const item: ComplianceCheckState = {
			id,
			charityAbn,
			ruleId,
			status,
			evidenceNote,
			updatedAt: new Date().toISOString()
		};
		await saveComplianceState(item);
		const idx = this.allCompliance.findIndex((c) => c.id === id);
		if (idx >= 0) {
			this.allCompliance[idx] = item;
		} else {
			this.allCompliance = [...this.allCompliance, item];
		}
	}

	async addVolunteer(entry: Omit<VolunteerEntry, 'charityAbn'>): Promise<void> {
		const scoped: VolunteerEntry = { ...entry, charityAbn: this.activeCharity.abn };
		await saveVolunteer(scoped);
		this.allVolunteers = [scoped, ...this.allVolunteers];
	}

	async removeVolunteer(id: string): Promise<void> {
		await deleteVolunteer(id);
		this.allVolunteers = this.allVolunteers.filter((v) => v.id !== id);
	}

	async addDonation(entry: Omit<DonationEntry, 'charityAbn'>): Promise<void> {
		const scoped: DonationEntry = { ...entry, charityAbn: this.activeCharity.abn };
		await saveDonation(scoped);
		this.allDonations = [scoped, ...this.allDonations];
	}

	async removeDonation(id: string): Promise<void> {
		await deleteDonation(id);
		this.allDonations = this.allDonations.filter((d) => d.id !== id);
	}

	async addGrant(entry: Omit<GrantEntry, 'charityAbn'>): Promise<void> {
		const scoped: GrantEntry = { ...entry, charityAbn: this.activeCharity.abn };
		await saveGrant(scoped);
		this.allGrants = [scoped, ...this.allGrants];
	}

	async updateGrant(entry: GrantEntry): Promise<void> {
		await saveGrant(entry);
		this.allGrants = this.allGrants.map((g) => (g.id === entry.id ? entry : g));
	}

	async removeGrant(id: string): Promise<void> {
		await deleteGrant(id);
		this.allGrants = this.allGrants.filter((g) => g.id !== id);
	}

	updateAiSettings(next: AiSettings): void {
		this.aiSettings = next;
		saveAiSettings(next);
	}

	async loadDemoScenario(): Promise<void> {
		const charityAbn = this.activeCharity.abn;
		for (const item of DEMO_COMPLIANCE) {
			await saveComplianceState({
				...item,
				charityAbn,
				id: `${charityAbn}:${item.ruleId}`
			});
		}
		for (const v of DEMO_VOLUNTEERS) {
			await saveVolunteer({ ...v, id: `${charityAbn}:${v.id}`, charityAbn });
		}
		for (const d of DEMO_DONATIONS) {
			await saveDonation({ ...d, id: `${charityAbn}:${d.id}`, charityAbn });
		}
		for (const g of DEMO_GRANTS) {
			await saveGrant({ ...g, id: `${charityAbn}:${g.id}`, charityAbn });
		}
		await this.reloadFromDb();
	}
}

export const workspace = new WorkspaceStore();
