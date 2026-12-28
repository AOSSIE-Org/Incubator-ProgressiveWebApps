import { describe, expect, it } from 'vitest';
import { interpretDecile, matchSeifaForCharity, parseSeifaCsv } from './seifa';
import { SEED_SEIFA } from './seed-data';

describe('ABS SEIFA LGA parser and matcher', () => {
	it('skips preamble metadata rows and parses SEIFA LGA metrics', () => {
		const csv = [
			'ABS SEIFA 2021 LGA Extract',
			'LGA_CODE_2021,LGA_NAME_2021,State,IRSD_Score,IRSD_Decile,IRSAD_Score,IRSAD_Decile,Postcodes',
			'45680,Playford,SA,858,1,853,1,"5112;5113"'
		].join('\n');

		const rows = parseSeifaCsv(csv);
		expect(rows).toHaveLength(1);
		expect(rows[0].lgaName).toBe('Playford');
		expect(rows[0].irsdDecile).toBe(1);
		expect(rows[0].postcodes).toEqual(['5112', '5113']);
	});

	it('matches charity postcode or LGA name against SEIFA records', () => {
		const match = matchSeifaForCharity('3020', undefined, 'Sunshine', SEED_SEIFA);
		expect(match?.lgaName).toBe('Brimbank');
		expect(interpretDecile(match?.irsdDecile ?? 5)).toContain('Bottom 20%');
	});
});
