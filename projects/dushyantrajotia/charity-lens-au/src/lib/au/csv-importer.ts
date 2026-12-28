import { isValidAbn, normalizeAbn } from './abn';
import type { AustralianState, CharityRecord, CharitySize } from './types';

const STATE_COLUMNS: { col: string; state: AustralianState }[] = [
	{ col: 'operates_in_nsw', state: 'NSW' },
	{ col: 'operates_in_vic', state: 'VIC' },
	{ col: 'operates_in_qld', state: 'QLD' },
	{ col: 'operates_in_wa', state: 'WA' },
	{ col: 'operates_in_sa', state: 'SA' },
	{ col: 'operates_in_tas', state: 'TAS' },
	{ col: 'operates_in_act', state: 'ACT' },
	{ col: 'operates_in_nt', state: 'NT' }
];

const PURPOSE_LABEL_MAP: Record<string, string> = {
	advancing_education: 'Advancing education',
	advancing_health: 'Advancing health',
	advancing_religion: 'Advancing religion',
	advancing_culture: 'Advancing culture',
	advancing_social_or_public_welfare: 'Advancing social or public welfare',
	advancing_natural_environment: 'Advancing natural environment',
	promoting_or_protecting_human_rights: 'Promoting or protecting human rights',
	promoting_human_rights: 'Promoting or protecting human rights',
	promoting_reconciliation__mutual_respect_and_tolerance:
		'Promoting reconciliation, mutual respect and tolerance',
	promoting_reconciliation: 'Promoting reconciliation, mutual respect and tolerance',
	preventing_or_relieving_suffering_of_animals: 'Preventing or relieving suffering of animals',
	advancing_security_or_safety_of_australia_or_australian_public: 'Advancing security or safety',
	other_charitable_purposes: 'Other charitable purposes'
};

const BENEFICIARY_COLUMNS: { key: string; label: string }[] = [
	{ key: 'children', label: 'Children (under 15)' },
	{ key: 'youth', label: 'Youth (15–24)' },
	{ key: 'aged_persons', label: 'Older people (65+)' },
	{ key: 'aboriginal_or_tsi', label: 'Aboriginal and Torres Strait Islander peoples' },
	{ key: 'people_with_disabilities', label: 'People with disabilities' },
	{ key: 'people_at_risk_of_homelessness', label: 'People at risk of homelessness' },
	{ key: 'financially_disadvantaged', label: 'Financially disadvantaged people' },
	{ key: 'general_community_in_australia', label: 'General community in Australia' },
	{ key: 'rural_regional_remote_communities', label: 'Rural/regional/remote communities' },
	{ key: 'migrants_refugees_or_asylum_seekers', label: 'Migrants, refugees or asylum seekers' },
	{ key: 'veterans_or_their_families', label: 'Veterans or their families' },
	{ key: 'victims_of_disaster', label: 'Victims of disaster' },
	{ key: 'females', label: 'Women and girls' },
	{ key: 'males', label: 'Men and boys' },
	{ key: 'lgbtiqa+', label: 'LGBTIQA+ people' }
];

/**
 * Parse a single CSV line respecting RFC-4180 quoted fields and escaped quotes.
 */
export function parseCsvRows(text: string): string[][] {
	const rows: string[][] = [];
	let currentRow: string[] = [];
	let currentField = '';
	let inQuotes = false;

	const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

	for (let i = 0; i < clean.length; i++) {
		const ch = clean[i];
		if (inQuotes) {
			if (ch === '"') {
				if (clean[i + 1] === '"') {
					currentField += '"';
					i++;
				} else {
					inQuotes = false;
				}
			} else {
				currentField += ch;
			}
		} else if (ch === '"') {
			inQuotes = true;
		} else if (ch === ',') {
			currentRow.push(currentField);
			currentField = '';
		} else if (ch === '\r') {
			if (clean[i + 1] === '\n') {
				i++;
			}
			currentRow.push(currentField);
			if (currentRow.some((cell) => cell.length > 0)) {
				rows.push(currentRow);
			}
			currentRow = [];
			currentField = '';
		} else if (ch === '\n') {
			currentRow.push(currentField);
			if (currentRow.some((cell) => cell.length > 0)) {
				rows.push(currentRow);
			}
			currentRow = [];
			currentField = '';
		} else {
			currentField += ch;
		}
	}

	if (currentField.length > 0 || currentRow.length > 0) {
		currentRow.push(currentField);
		if (currentRow.some((cell) => cell.length > 0)) {
			rows.push(currentRow);
		}
	}

	return rows;
}

function normalizeHeader(header: string): string {
	return header
		.trim()
		.toLowerCase()
		.replace(/[\s-]+/g, '_');
}

function isTruthyFlag(val: string | undefined): boolean {
	if (!val) return false;
	const clean = val.trim().toLowerCase();
	return clean === 'y' || clean === 'yes' || clean === 'true' || clean === '1';
}

function normalizeSize(val: string | undefined): CharitySize {
	const clean = (val ?? '').trim().toLowerCase();
	if (clean === 'small') return 'Small';
	if (clean === 'medium') return 'Medium';
	if (clean === 'large') return 'Large';
	return 'Unknown';
}

export interface AcncCsvImportResult {
	records: CharityRecord[];
	skippedRows: number;
	detectedColumns: number;
}

/**
 * Map rows from ACNC `datadotgov_main.csv` (or `publicdata.au` exports) into CharityRecord[].
 */
export function parseAcncCsv(csvText: string): AcncCsvImportResult {
	const rows = parseCsvRows(csvText);
	if (rows.length < 2) {
		return { records: [], skippedRows: 0, detectedColumns: rows[0]?.length ?? 0 };
	}

	const headers = rows[0].map(normalizeHeader);
	const colIndex = new Map<string, number>();
	headers.forEach((h, i) => colIndex.set(h, i));

	const get = (row: string[], ...candidates: string[]): string => {
		for (const c of candidates) {
			const idx = colIndex.get(c);
			if (idx !== undefined) {
				return (row[idx] ?? '').trim();
			}
		}
		return '';
	};

	const records: CharityRecord[] = [];
	let skippedRows = 0;

	for (let r = 1; r < rows.length; r++) {
		const row = rows[r];
		const rawAbn = get(row, 'abn');
		const abn = normalizeAbn(rawAbn);
		const legalName = get(row, 'charity_legal_name', 'legal_name', 'name');

		if (!abn || !legalName || !isValidAbn(abn)) {
			skippedRows++;
			continue;
		}

		const operatingStates: AustralianState[] = [];
		for (const item of STATE_COLUMNS) {
			if (isTruthyFlag(get(row, item.col))) {
				operatingStates.push(item.state);
			}
		}

		const primaryState = get(row, 'state').toUpperCase();
		if (
			operatingStates.length === 0 &&
			(['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'] as string[]).includes(primaryState)
		) {
			operatingStates.push(primaryState as AustralianState);
		}

		const purposes: string[] = [];
		for (const [key, label] of Object.entries(PURPOSE_LABEL_MAP)) {
			if (isTruthyFlag(get(row, key))) {
				purposes.push(label);
			}
		}

		const beneficiaries: string[] = [];
		for (const b of BENEFICIARY_COLUMNS) {
			if (isTruthyFlag(get(row, b.key))) {
				beneficiaries.push(b.label);
			}
		}

		const operatingCountries = get(row, 'operating_countries');
		const operatesOverseas =
			operatingCountries.length > 0 &&
			operatingCountries.toLowerCase() !== 'australia' &&
			operatingCountries.toLowerCase() !== 'au';

		records.push({
			abn,
			legalName,
			otherNames: get(row, 'other_organisation_names', 'other_names'),
			charitySize: normalizeSize(get(row, 'charity_size', 'size')),
			registrationDate: get(row, 'registration_date'),
			status: get(row, 'status') || 'Registered',
			townCity: get(row, 'town_city', 'suburb', 'city'),
			state: primaryState,
			postcode: get(row, 'postcode'),
			website: get(row, 'charity_website', 'website'),
			operatingStates,
			operatesOverseas,
			purposes,
			beneficiaries,
			pbi: isTruthyFlag(get(row, 'pbi')),
			hpc: isTruthyFlag(get(row, 'hpc')),
			source: 'imported'
		});
	}

	return {
		records,
		skippedRows,
		detectedColumns: headers.length
	};
}
