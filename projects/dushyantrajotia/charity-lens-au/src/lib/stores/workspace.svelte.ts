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
	charities = $state<CharityRecord[]>(SEED_CHARITIES);
	seifa = $state<SeifaLgaRecord[]>(SEED_SEIFA);
	activeAbn = $state<string>(SEED_CHARITIES[0].abn);
	compliance = $state<ComplianceCheckState[]>([]);
	volunteers = $state<VolunteerEntry[]>([]);
	donations = $state<DonationEntry[]>([]);
	grants = $state<GrantEntry[]>([]);
	aiSettings = $state<AiSettings>({ ...DEFAULT_AI_SETTINGS });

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

	async init(): Promise<void> {
		if (this.ready || typeof window === 'undefined') return;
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
		this.compliance = compliance;
		this.volunteers = volunteers;
		this.donations = donations;
		this.grants = grants;
		this.aiSettings = loadAiSettings();

		const savedAbn = getActiveAbn();
		if (savedAbn && charities.some((c) => c.abn === savedAbn)) {
			this.activeAbn = savedAbn;
		} else if (charities[0]) {
			this.activeAbn = charities[0].abn;
		}
		this.ready = true;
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
		const item: ComplianceCheckState = {
			ruleId,
			status,
			evidenceNote,
			updatedAt: new Date().toISOString()
		};
		await saveComplianceState(item);
		const idx = this.compliance.findIndex((c) => c.ruleId === ruleId);
		if (idx >= 0) {
			this.compliance[idx] = item;
		} else {
			this.compliance = [...this.compliance, item];
		}
	}

	async addVolunteer(entry: VolunteerEntry): Promise<void> {
		await saveVolunteer(entry);
		this.volunteers = [entry, ...this.volunteers];
	}

	async removeVolunteer(id: string): Promise<void> {
		await deleteVolunteer(id);
		this.volunteers = this.volunteers.filter((v) => v.id !== id);
	}

	async addDonation(entry: DonationEntry): Promise<void> {
		await saveDonation(entry);
		this.donations = [entry, ...this.donations];
	}

	async removeDonation(id: string): Promise<void> {
		await deleteDonation(id);
		this.donations = this.donations.filter((d) => d.id !== id);
	}

	async addGrant(entry: GrantEntry): Promise<void> {
		await saveGrant(entry);
		this.grants = [entry, ...this.grants];
	}

	async updateGrant(entry: GrantEntry): Promise<void> {
		await saveGrant(entry);
		this.grants = this.grants.map((g) => (g.id === entry.id ? entry : g));
	}

	async removeGrant(id: string): Promise<void> {
		await deleteGrant(id);
		this.grants = this.grants.filter((g) => g.id !== id);
	}

	updateAiSettings(next: AiSettings): void {
		this.aiSettings = next;
		saveAiSettings(next);
	}

	async loadDemoScenario(): Promise<void> {
		for (const item of DEMO_COMPLIANCE) {
			await saveComplianceState(item);
		}
		for (const v of DEMO_VOLUNTEERS) {
			await saveVolunteer(v);
		}
		for (const d of DEMO_DONATIONS) {
			await saveDonation(d);
		}
		for (const g of DEMO_GRANTS) {
			await saveGrant(g);
		}
		await this.reloadFromDb();
	}
}

export const workspace = new WorkspaceStore();
