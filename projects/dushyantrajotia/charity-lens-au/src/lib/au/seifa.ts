import { parseCsvRows } from './csv-importer';
import type { SeifaLgaRecord } from './types';

function normalizeCol(h: string): string {
	return h
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_');
}

function normalizeName(name: string): string {
	return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function toNullableScore(v: string | undefined): number | null {
	if (!v) return null;
	const cleaned = v.replace(/,/g, '').trim();
	if (!cleaned) return null;
	const n = Number(cleaned);
	return Number.isFinite(n) && n > 0 ? n : null;
}

function toNullableDecile(v: string | undefined): number | null {
	if (!v) return null;
	const cleaned = v.replace(/,/g, '').trim();
	if (!cleaned) return null;
	const n = Number(cleaned);
	return Number.isInteger(n) && n >= 1 && n <= 10 ? n : null;
}

export function interpretDecile(decile: number | null): string {
	if (decile === null) return 'SEIFA decile unavailable — verify against ABS SEIFA 2021 tables.';
	if (decile <= 2) return 'High socio-economic disadvantage (Bottom 20% nationally)';
	if (decile <= 4) return 'Above-average socio-economic disadvantage (Deciles 3–4)';
	if (decile <= 6) return 'Middle socio-economic band (Deciles 5–6)';
	if (decile <= 8) return 'Lower socio-economic disadvantage (Deciles 7–8)';
	return 'Least disadvantaged / highest advantage band (Top 20%)';
}

export function parseSeifaCsv(csvText: string): SeifaLgaRecord[] {
	const rows = parseCsvRows(csvText);
	if (rows.length < 2) return [];

	// ABS CSVs sometimes contain title/blank rows before the actual header row.
	let headerRowIndex = 0;
	for (let i = 0; i < Math.min(10, rows.length); i++) {
		const joined = rows[i].map(normalizeCol).join(',');
		if (joined.includes('lga_code') || joined.includes('lga_name')) {
			headerRowIndex = i;
			break;
		}
	}

	const headers = rows[headerRowIndex].map(normalizeCol);
	const index = new Map<string, number>();
	headers.forEach((h, i) => index.set(h, i));

	const get = (row: string[], ...keys: string[]): string => {
		for (const k of keys) {
			const idx = index.get(k);
			if (idx !== undefined) return (row[idx] ?? '').trim();
		}
		return '';
	};

	const out: SeifaLgaRecord[] = [];
	for (let r = headerRowIndex + 1; r < rows.length; r++) {
		const row = rows[r];
		const lgaCode = get(row, 'lga_code_2021', 'lga_code', 'code');
		const lgaName = get(row, 'lga_name_2021', 'lga_name', 'name');
		if (!lgaCode || !lgaName) continue;

		const postcodesRaw = get(row, 'postcodes', 'postcode');
		const postcodes = postcodesRaw
			? postcodesRaw
					.split(/[;|,\s]+/)
					.map((p) => p.trim())
					.filter((p) => /^\d{4}$/.test(p))
			: [];

		out.push({
			lgaCode,
			lgaName,
			state: get(row, 'state', 'state_territory').toUpperCase(),
			irsdScore: toNullableScore(get(row, 'irsd_score', 'irsd___score', 'score')),
			irsdDecile: toNullableDecile(get(row, 'irsd_decile', 'irsd_australia_decile', 'decile')),
			irsadScore: toNullableScore(get(row, 'irsad_score', 'irsad___score')),
			irsadDecile: toNullableDecile(get(row, 'irsad_decile', 'irsad_australia_decile')),
			ierDecile: toNullableDecile(get(row, 'ier_decile', 'ier_australia_decile')),
			ieoDecile: toNullableDecile(get(row, 'ieo_decile', 'ieo_australia_decile')),
			postcodes
		});
	}

	return out;
}

export function matchSeifaForCharity(
	postcode: string,
	lgaName: string | undefined,
	townCity: string,
	seifaRecords: SeifaLgaRecord[]
): SeifaLgaRecord | null {
	const cleanPostcode = postcode.trim();
	const normalizedCandidate = normalizeName(lgaName || townCity);

	if (cleanPostcode) {
		const postcodeMatches = seifaRecords.filter((s) => s.postcodes.includes(cleanPostcode));
		if (postcodeMatches.length === 1) {
			return postcodeMatches[0];
		}
		if (postcodeMatches.length > 1 && normalizedCandidate) {
			const exact = postcodeMatches.filter((s) => normalizeName(s.lgaName) === normalizedCandidate);
			if (exact.length === 1) return exact[0];
		}
		if (postcodeMatches.length > 1) {
			return null;
		}
	}

	if (normalizedCandidate) {
		const exactMatches = seifaRecords.filter(
			(s) => normalizeName(s.lgaName) === normalizedCandidate
		);
		if (exactMatches.length === 1) {
			return exactMatches[0];
		}
		if (exactMatches.length === 0) {
			const partialMatches = seifaRecords.filter((s) =>
				normalizeName(s.lgaName).includes(normalizedCandidate)
			);
			if (partialMatches.length === 1) {
				return partialMatches[0];
			}
		}
	}

	return null;
}
