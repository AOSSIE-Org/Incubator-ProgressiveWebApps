import { parseCsvRows } from './csv-importer';
import type { SeifaLgaRecord } from './types';

function normalizeCol(h: string): string {
	return h
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_');
}

function toNumber(v: string | undefined, fallback = 0): number {
	if (!v) return fallback;
	const n = Number(v.replace(/,/g, '').trim());
	return Number.isFinite(n) ? n : fallback;
}

export function interpretDecile(decile: number): string {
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
			irsdScore: toNumber(get(row, 'irsd_score', 'irsd___score', 'score')),
			irsdDecile: toNumber(get(row, 'irsd_decile', 'irsd_australia_decile', 'decile')),
			irsadScore: toNumber(get(row, 'irsad_score', 'irsad___score')),
			irsadDecile: toNumber(get(row, 'irsad_decile', 'irsad_australia_decile')),
			ierDecile: toNumber(get(row, 'ier_decile', 'ier_australia_decile')) || undefined,
			ieoDecile: toNumber(get(row, 'ieo_decile', 'ieo_australia_decile')) || undefined,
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
	if (cleanPostcode) {
		const byPostcode = seifaRecords.find((s) => s.postcodes.includes(cleanPostcode));
		if (byPostcode) return byPostcode;
	}

	const candidate = (lgaName || townCity).trim().toLowerCase();
	if (candidate) {
		const byName = seifaRecords.find((s) => s.lgaName.toLowerCase().includes(candidate));
		if (byName) return byName;
	}

	return null;
}
