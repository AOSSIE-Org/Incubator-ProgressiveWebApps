import { isValidAbn } from '../au/abn';
import { SEED_CHARITIES, SEED_SEIFA } from '../au/seed-data';
import type {
	AiSettings,
	CharityRecord,
	ComplianceCheckState,
	DonationEntry,
	GrantEntry,
	SeifaLgaRecord,
	VolunteerEntry,
	WorkspaceBackup
} from '../au/types';

const DB_NAME = 'charity-lens-au-db';
const DB_VERSION = 2;
const AI_SETTINGS_KEY = 'charity-lens-au:ai-settings';
const ACTIVE_ABN_KEY = 'charity-lens-au:active-abn';

export const DEFAULT_AI_SETTINGS: AiSettings = {
	mode: 'ollama',
	browserModel: 'Llama-3.2-1B-Instruct-q4f32_1-MLC',
	ollamaUrl: 'http://localhost:11434',
	ollamaModel: 'llama3.2',
	cloudKind: 'openai',
	cloudEndpoint: 'https://api.openai.com/v1/chat/completions',
	cloudModel: 'gpt-4o-mini',
	cloudApiKey: '',
	cloudKeys: {
		openai: '',
		gemini: '',
		anthropic: ''
	}
};

const isBrowser = typeof window !== 'undefined' && typeof indexedDB !== 'undefined';

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		if (!isBrowser) {
			reject(new Error('IndexedDB unavailable outside browser'));
			return;
		}
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = (event) => {
			const db = req.result;
			if (!db.objectStoreNames.contains('charities')) {
				const store = db.createObjectStore('charities', { keyPath: 'abn' });
				store.createIndex('state', 'state', { unique: false });
				store.createIndex('postcode', 'postcode', { unique: false });
			}
			if (!db.objectStoreNames.contains('seifa')) {
				db.createObjectStore('seifa', { keyPath: 'lgaCode' });
			}
			if (!db.objectStoreNames.contains('compliance')) {
				db.createObjectStore('compliance', { keyPath: 'id' });
			} else if (event.oldVersion < 2) {
				db.deleteObjectStore('compliance');
				db.createObjectStore('compliance', { keyPath: 'id' });
			}
			if (!db.objectStoreNames.contains('volunteers')) {
				db.createObjectStore('volunteers', { keyPath: 'id' });
			}
			if (!db.objectStoreNames.contains('donations')) {
				db.createObjectStore('donations', { keyPath: 'id' });
			}
			if (!db.objectStoreNames.contains('grants')) {
				db.createObjectStore('grants', { keyPath: 'id' });
			}
			if (!db.objectStoreNames.contains('meta')) {
				db.createObjectStore('meta', { keyPath: 'key' });
			}
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
	});
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(storeName, 'readonly');
		const store = tx.objectStore(storeName);
		const req = store.getAll();
		req.onsuccess = () => resolve((req.result ?? []) as T[]);
		req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
		tx.oncomplete = () => db.close();
	});
}

async function putItemInStore<T>(storeName: string, item: T): Promise<void> {
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(storeName, 'readwrite');
		tx.objectStore(storeName).put(item);
		tx.oncomplete = () => {
			db.close();
			resolve();
		};
		tx.onerror = () => {
			db.close();
			reject(tx.error ?? new Error('IndexedDB write failed'));
		};
	});
}

async function deleteItemInStore(storeName: string, key: IDBValidKey): Promise<void> {
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(storeName, 'readwrite');
		tx.objectStore(storeName).delete(key);
		tx.oncomplete = () => {
			db.close();
			resolve();
		};
		tx.onerror = () => {
			db.close();
			reject(tx.error ?? new Error('IndexedDB write failed'));
		};
	});
}

async function bulkPutInStore<T>(storeName: string, items: T[], clearFirst = false): Promise<void> {
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(storeName, 'readwrite');
		const store = tx.objectStore(storeName);
		if (clearFirst) {
			store.clear();
		}
		for (const item of items) {
			store.put(item);
		}
		tx.oncomplete = () => {
			db.close();
			resolve();
		};
		tx.onerror = () => {
			db.close();
			reject(tx.error ?? new Error('IndexedDB write failed'));
		};
	});
}

export async function ensureSeedData(): Promise<void> {
	if (!isBrowser) return;
	const existing = await getAllFromStore<CharityRecord>('charities');
	if (existing.length === 0) {
		await bulkPutInStore('charities', SEED_CHARITIES, false);
	}
	const existingSeifa = await getAllFromStore<SeifaLgaRecord>('seifa');
	if (existingSeifa.length === 0) {
		await bulkPutInStore('seifa', SEED_SEIFA, false);
	}
}

export async function listCharities(): Promise<CharityRecord[]> {
	await ensureSeedData();
	return getAllFromStore<CharityRecord>('charities');
}

export async function getCharityByAbn(abn: string): Promise<CharityRecord | null> {
	await ensureSeedData();
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction('charities', 'readonly');
		const req = tx.objectStore('charities').get(abn);
		req.onsuccess = () => resolve((req.result as CharityRecord | undefined) ?? null);
		req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
		tx.oncomplete = () => db.close();
	});
}

export async function saveCharity(record: CharityRecord): Promise<void> {
	await putItemInStore('charities', record);
}

/**
 * Replaces open-data charity records while preserving manually added
 * `Local Workspace Profile` entries.
 */
export async function replaceImportedCharities(records: CharityRecord[]): Promise<void> {
	const existing = await getAllFromStore<CharityRecord>('charities');
	const localProfiles = existing.filter((c) => c.status === 'Local Workspace Profile');
	const merged = new Map<string, CharityRecord>();
	for (const rec of records) {
		merged.set(rec.abn, rec);
	}
	for (const local of localProfiles) {
		if (!merged.has(local.abn)) {
			merged.set(local.abn, local);
		}
	}
	await bulkPutInStore('charities', Array.from(merged.values()), true);
}

export async function listSeifa(): Promise<SeifaLgaRecord[]> {
	await ensureSeedData();
	return getAllFromStore<SeifaLgaRecord>('seifa');
}

export async function replaceSeifaRecords(records: SeifaLgaRecord[]): Promise<void> {
	await bulkPutInStore('seifa', records, true);
}

export async function listComplianceStates(): Promise<ComplianceCheckState[]> {
	return getAllFromStore<ComplianceCheckState>('compliance');
}

export async function saveComplianceState(state: ComplianceCheckState): Promise<void> {
	await putItemInStore('compliance', state);
}

export async function listVolunteers(): Promise<VolunteerEntry[]> {
	return getAllFromStore<VolunteerEntry>('volunteers');
}

export async function saveVolunteer(entry: VolunteerEntry): Promise<void> {
	await putItemInStore('volunteers', entry);
}

export async function deleteVolunteer(id: string): Promise<void> {
	await deleteItemInStore('volunteers', id);
}

export async function listDonations(): Promise<DonationEntry[]> {
	return getAllFromStore<DonationEntry>('donations');
}

export async function saveDonation(entry: DonationEntry): Promise<void> {
	await putItemInStore('donations', entry);
}

export async function deleteDonation(id: string): Promise<void> {
	await deleteItemInStore('donations', id);
}

export async function listGrants(): Promise<GrantEntry[]> {
	return getAllFromStore<GrantEntry>('grants');
}

export async function saveGrant(entry: GrantEntry): Promise<void> {
	await putItemInStore('grants', entry);
}

export async function deleteGrant(id: string): Promise<void> {
	await deleteItemInStore('grants', id);
}

export function getActiveAbn(): string | null {
	if (!isBrowser) return null;
	return localStorage.getItem(ACTIVE_ABN_KEY);
}

export function setActiveAbn(abn: string | null): void {
	if (!isBrowser) return;
	if (abn) {
		localStorage.setItem(ACTIVE_ABN_KEY, abn);
	} else {
		localStorage.removeItem(ACTIVE_ABN_KEY);
	}
}

export function loadAiSettings(): AiSettings {
	if (!isBrowser)
		return { ...DEFAULT_AI_SETTINGS, cloudKeys: { ...DEFAULT_AI_SETTINGS.cloudKeys } };
	try {
		const raw = localStorage.getItem(AI_SETTINGS_KEY);
		if (!raw) return { ...DEFAULT_AI_SETTINGS, cloudKeys: { ...DEFAULT_AI_SETTINGS.cloudKeys } };
		const parsed = JSON.parse(raw) as Partial<AiSettings>;
		const cloudKeys = {
			...DEFAULT_AI_SETTINGS.cloudKeys,
			...(parsed.cloudKeys ?? {})
		};
		if (!parsed.cloudKeys && parsed.cloudApiKey && parsed.cloudKind) {
			cloudKeys[parsed.cloudKind] = parsed.cloudApiKey;
		}
		return {
			...DEFAULT_AI_SETTINGS,
			...parsed,
			cloudKeys,
			cloudApiKey: cloudKeys[parsed.cloudKind ?? DEFAULT_AI_SETTINGS.cloudKind] ?? ''
		};
	} catch {
		return { ...DEFAULT_AI_SETTINGS, cloudKeys: { ...DEFAULT_AI_SETTINGS.cloudKeys } };
	}
}

export function saveAiSettings(settings: AiSettings): void {
	if (!isBrowser) return;
	localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
}

export async function exportWorkspaceBackup(): Promise<WorkspaceBackup> {
	const activeAbn = getActiveAbn();
	const customCharity = activeAbn ? await getCharityByAbn(activeAbn) : null;
	const [compliance, volunteers, donations, grants] = await Promise.all([
		listComplianceStates(),
		listVolunteers(),
		listDonations(),
		listGrants()
	]);
	return {
		schemaVersion: 1,
		exportedAt: new Date().toISOString(),
		activeAbn,
		customCharity,
		compliance,
		volunteers,
		donations,
		grants
	};
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateWorkspaceBackup(input: unknown): WorkspaceBackup {
	if (!isObjectRecord(input) || input.schemaVersion !== 1) {
		throw new Error('Invalid backup file: expected schemaVersion 1.');
	}
	if (
		!Array.isArray(input.compliance) ||
		!Array.isArray(input.volunteers) ||
		!Array.isArray(input.donations) ||
		!Array.isArray(input.grants)
	) {
		throw new Error(
			'Incomplete backup file: compliance, volunteers, donations, and grants arrays are required.'
		);
	}

	const fallbackAbn =
		typeof input.activeAbn === 'string' && isValidAbn(input.activeAbn) ? input.activeAbn : '';

	const compliance: ComplianceCheckState[] = input.compliance.map((raw, i) => {
		if (!isObjectRecord(raw) || typeof raw.ruleId !== 'string' || typeof raw.status !== 'string') {
			throw new Error(`Invalid compliance record at index ${i}.`);
		}
		const charityAbn =
			typeof raw.charityAbn === 'string' && raw.charityAbn ? raw.charityAbn : fallbackAbn;
		return {
			id: typeof raw.id === 'string' && raw.id ? raw.id : `${charityAbn}:${raw.ruleId}`,
			charityAbn,
			ruleId: raw.ruleId,
			status: raw.status as ComplianceCheckState['status'],
			evidenceNote: typeof raw.evidenceNote === 'string' ? raw.evidenceNote : '',
			updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString()
		};
	});

	const volunteers: VolunteerEntry[] = input.volunteers.map((raw, i) => {
		if (
			!isObjectRecord(raw) ||
			typeof raw.id !== 'string' ||
			typeof raw.volunteerName !== 'string' ||
			typeof raw.hours !== 'number'
		) {
			throw new Error(`Invalid volunteer record at index ${i}.`);
		}
		return {
			id: raw.id,
			charityAbn:
				typeof raw.charityAbn === 'string' && raw.charityAbn ? raw.charityAbn : fallbackAbn,
			date: typeof raw.date === 'string' ? raw.date : '',
			volunteerName: raw.volunteerName,
			role: typeof raw.role === 'string' ? raw.role : 'Volunteer',
			program: typeof raw.program === 'string' ? raw.program : 'General',
			hours: raw.hours,
			notes: typeof raw.notes === 'string' ? raw.notes : ''
		};
	});

	const donations: DonationEntry[] = input.donations.map((raw, i) => {
		if (
			!isObjectRecord(raw) ||
			typeof raw.id !== 'string' ||
			typeof raw.donorOrSource !== 'string' ||
			typeof raw.amountAud !== 'number'
		) {
			throw new Error(`Invalid donation record at index ${i}.`);
		}
		return {
			id: raw.id,
			charityAbn:
				typeof raw.charityAbn === 'string' && raw.charityAbn ? raw.charityAbn : fallbackAbn,
			date: typeof raw.date === 'string' ? raw.date : '',
			donorOrSource: raw.donorOrSource,
			kind: (typeof raw.kind === 'string' ? raw.kind : 'cash') as DonationEntry['kind'],
			amountAud: raw.amountAud,
			receiptRef: typeof raw.receiptRef === 'string' ? raw.receiptRef : '',
			restrictedToGrantId:
				typeof raw.restrictedToGrantId === 'string' ? raw.restrictedToGrantId : undefined,
			notes: typeof raw.notes === 'string' ? raw.notes : ''
		};
	});

	const grants: GrantEntry[] = input.grants.map((raw, i) => {
		if (
			!isObjectRecord(raw) ||
			typeof raw.id !== 'string' ||
			typeof raw.title !== 'string' ||
			typeof raw.awardedAud !== 'number'
		) {
			throw new Error(`Invalid grant record at index ${i}.`);
		}
		return {
			id: raw.id,
			charityAbn:
				typeof raw.charityAbn === 'string' && raw.charityAbn ? raw.charityAbn : fallbackAbn,
			title: raw.title,
			funder: typeof raw.funder === 'string' ? raw.funder : '',
			jurisdiction: (typeof raw.jurisdiction === 'string'
				? raw.jurisdiction
				: 'Federal') as GrantEntry['jurisdiction'],
			status: (typeof raw.status === 'string' ? raw.status : 'active') as GrantEntry['status'],
			dueDate: typeof raw.dueDate === 'string' ? raw.dueDate : '',
			acquittalDate: typeof raw.acquittalDate === 'string' ? raw.acquittalDate : '',
			requestedAud: typeof raw.requestedAud === 'number' ? raw.requestedAud : 0,
			awardedAud: raw.awardedAud,
			spentAud: typeof raw.spentAud === 'number' ? raw.spentAud : 0,
			evidenceNotes: typeof raw.evidenceNotes === 'string' ? raw.evidenceNotes : ''
		};
	});

	const customCharity =
		isObjectRecord(input.customCharity) &&
		typeof input.customCharity.abn === 'string' &&
		typeof input.customCharity.legalName === 'string'
			? (input.customCharity as unknown as CharityRecord)
			: null;

	return {
		schemaVersion: 1,
		exportedAt: typeof input.exportedAt === 'string' ? input.exportedAt : new Date().toISOString(),
		activeAbn: typeof input.activeAbn === 'string' ? input.activeAbn : null,
		customCharity,
		compliance,
		volunteers,
		donations,
		grants
	};
}

export async function importWorkspaceBackup(rawInput: unknown): Promise<void> {
	const backup = validateWorkspaceBackup(rawInput);
	const stores = backup.customCharity
		? ['charities', 'compliance', 'volunteers', 'donations', 'grants']
		: ['compliance', 'volunteers', 'donations', 'grants'];

	const db = await openDb();
	await new Promise<void>((resolve, reject) => {
		const tx = db.transaction(stores, 'readwrite');
		tx.oncomplete = () => {
			db.close();
			if (backup.activeAbn) {
				setActiveAbn(backup.activeAbn);
			}
			resolve();
		};
		tx.onerror = () => {
			db.close();
			reject(tx.error ?? new Error('Atomic restore transaction failed.'));
		};
		tx.onabort = () => {
			db.close();
			reject(tx.error ?? new Error('Atomic restore transaction aborted.'));
		};

		try {
			if (backup.customCharity) {
				tx.objectStore('charities').put(backup.customCharity);
			}
			const putAll = <T>(storeName: string, rows: T[]) => {
				const store = tx.objectStore(storeName);
				store.clear();
				for (const row of rows) {
					store.put(row);
				}
			};
			putAll('compliance', backup.compliance);
			putAll('volunteers', backup.volunteers);
			putAll('donations', backup.donations);
			putAll('grants', backup.grants);
		} catch (err) {
			tx.abort();
			reject(err instanceof Error ? err : new Error(String(err)));
		}
	});
}

export function escapeCsvCell(value: string | number | undefined): string {
	if (typeof value === 'number') {
		return Number.isFinite(value) ? String(value) : '';
	}
	const str = String(value ?? '');
	// Neutralise spreadsheet formula injection on text cells (CWE-1236).
	const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
	if (/[",\r\n]/.test(safe)) {
		return `"${safe.replace(/"/g, '""')}"`;
	}
	return safe;
}

export function toCsv(headers: string[], rows: (string | number | undefined)[][]): string {
	const lines = [headers.map(escapeCsvCell).join(',')];
	for (const row of rows) {
		lines.push(row.map(escapeCsvCell).join(','));
	}
	return lines.join('\r\n');
}
