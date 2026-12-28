import { describe, expect, it } from 'vitest';
import { isValidAbn } from './abn';
import { parseAcncCsv } from './csv-importer';
import { buildSampleAcncCsv, buildSampleSeifaCsv } from './sample-csv';
import { parseSeifaCsv } from './seifa';

describe('Offline sample CSV generators', () => {
	it('produces valid ACNC and SEIFA CSVs that round-trip through the importers', () => {
		const acnc = parseAcncCsv(buildSampleAcncCsv());
		expect(acnc.skippedRows).toBe(0);
		expect(acnc.records).toHaveLength(2);
		for (const r of acnc.records) {
			expect(isValidAbn(r.abn)).toBe(true);
		}

		const seifa = parseSeifaCsv(buildSampleSeifaCsv());
		expect(seifa).toHaveLength(2);
		expect(seifa[0].postcodes).toContain('2640');
	});
});
