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
const DB_VERSION = 1;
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
	cloudApiKey: ''
};

const isBrowser = typeof window !== 'undefined' && typeof indexedDB !== 'undefined';

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		if (!isBrowser) {
			reject(new Error('IndexedDB unavailable outside browser'));
			return;
		}
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = () => {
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
				db.createObjectStore('compliance', { keyPath: 'ruleId' });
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

export async function replaceImportedCharities(records: CharityRecord[]): Promise<void> {
	await bulkPutInStore('charities', records, true);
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
	if (!isBrowser) return { ...DEFAULT_AI_SETTINGS };
	try {
		const raw = localStorage.getItem(AI_SETTINGS_KEY);
		if (!raw) return { ...DEFAULT_AI_SETTINGS };
		return { ...DEFAULT_AI_SETTINGS, ...(JSON.parse(raw) as Partial<AiSettings>) };
	} catch {
		return { ...DEFAULT_AI_SETTINGS };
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

export async function importWorkspaceBackup(backup: WorkspaceBackup): Promise<void> {
	if (backup.schemaVersion !== 1) {
		throw new Error('Unsupported backup schema version');
	}
	if (backup.customCharity) {
		await saveCharity(backup.customCharity);
	}
	if (backup.activeAbn) {
		setActiveAbn(backup.activeAbn);
	}
	await Promise.all([
		bulkPutInStore('compliance', backup.compliance ?? [], true),
		bulkPutInStore('volunteers', backup.volunteers ?? [], true),
		bulkPutInStore('donations', backup.donations ?? [], true),
		bulkPutInStore('grants', backup.grants ?? [], true)
	]);
}

function escapeCsvCell(value: string | number | undefined): string {
	const str = String(value ?? '');
	if (/[",\r\n]/.test(str)) {
		return `"${str.replace(/"/g, '""')}"`;
	}
	return str;
}

export function toCsv(headers: string[], rows: (string | number | undefined)[][]): string {
	const lines = [headers.map(escapeCsvCell).join(',')];
	for (const row of rows) {
		lines.push(row.map(escapeCsvCell).join(','));
	}
	return lines.join('\r\n');
}
