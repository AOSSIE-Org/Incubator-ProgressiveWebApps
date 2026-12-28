export type CharitySize = 'Small' | 'Medium' | 'Large' | 'Unknown';

export type AustralianState = 'NSW' | 'VIC' | 'QLD' | 'WA' | 'SA' | 'TAS' | 'ACT' | 'NT';

export interface CharityRecord {
	abn: string;
	legalName: string;
	otherNames: string;
	charitySize: CharitySize;
	registrationDate: string;
	status: string;
	townCity: string;
	state: string;
	postcode: string;
	website: string;
	operatingStates: AustralianState[];
	operatesOverseas: boolean;
	purposes: string[];
	beneficiaries: string[];
	pbi: boolean;
	hpc: boolean;
	lgaName?: string;
	source: 'seed' | 'imported';
}

export interface SeifaLgaRecord {
	lgaCode: string;
	lgaName: string;
	state: string;
	irsdScore: number;
	irsdDecile: number;
	irsadScore: number;
	irsadDecile: number;
	ierDecile?: number;
	ieoDecile?: number;
	postcodes: string[];
	notes?: string;
}

export type ComplianceStatus = 'todo' | 'in_progress' | 'done' | 'not_applicable';

export interface ComplianceRule {
	id: string;
	category: 'ais' | 'governance' | 'financial' | 'fundraising' | 'overseas';
	title: string;
	summary: string;
	appliesToSizes: CharitySize[];
	requiresOverseas?: boolean;
	referenceLabel: string;
	referenceUrl: string;
}

export interface ComplianceCheckState {
	ruleId: string;
	status: ComplianceStatus;
	evidenceNote: string;
	updatedAt: string;
}

export interface VolunteerEntry {
	id: string;
	date: string;
	volunteerName: string;
	role: string;
	program: string;
	hours: number;
	notes: string;
}

export interface DonationEntry {
	id: string;
	date: string;
	donorOrSource: string;
	kind: 'cash' | 'in_kind' | 'grant_receipt';
	amountAud: number;
	receiptRef: string;
	restrictedToGrantId?: string;
	notes: string;
}

export interface GrantEntry {
	id: string;
	title: string;
	funder: string;
	jurisdiction: 'Federal' | AustralianState | 'Philanthropic' | 'Local Council';
	status: 'drafting' | 'submitted' | 'active' | 'acquitted';
	dueDate: string;
	acquittalDate: string;
	requestedAud: number;
	awardedAud: number;
	spentAud: number;
	evidenceNotes: string;
}

export type AiProviderMode = 'browser' | 'ollama' | 'cloud';
export type CloudProviderKind = 'openai' | 'gemini' | 'anthropic';

export interface AiSettings {
	mode: AiProviderMode;
	browserModel: string;
	ollamaUrl: string;
	ollamaModel: string;
	cloudKind: CloudProviderKind;
	cloudEndpoint: string;
	cloudModel: string;
	cloudApiKey: string;
}

export interface WorkspaceBackup {
	schemaVersion: 1;
	exportedAt: string;
	activeAbn: string | null;
	customCharity: CharityRecord | null;
	compliance: ComplianceCheckState[];
	volunteers: VolunteerEntry[];
	donations: DonationEntry[];
	grants: GrantEntry[];
}
