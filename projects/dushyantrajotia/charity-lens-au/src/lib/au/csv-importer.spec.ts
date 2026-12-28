import { describe, expect, it } from 'vitest';
import { parseAcncCsv } from './csv-importer';

describe('ACNC CSV importer', () => {
	it('parses quoted fields and normalizes data.gov.au column headers', () => {
		const csv = [
			'ABN,Charity_Legal_Name,Other_Organisation_Names,Charity_Size,Town_City,State,Postcode,Operates_in_NSW,Operates_in_VIC,Operating_Countries,Advancing_Education,Youth,PBI',
			'"51 800 000 291","Riverina Hub, Inc.","Hub NSW",Small,Wagga Wagga,NSW,2650,Y,N,Australia,Y,Y,Y',
			'12345678901,Bad Checksum Charity,,Small,Sydney,NSW,2000,Y,N,Australia,N,N,N',
			'51800000340,Western Plains Pantry,,Medium,Sunshine,VIC,3020,N,Y,"Australia,Fiji",N,Y,N'
		].join('\r\n');

		const result = parseAcncCsv(csv);
		expect(result.skippedRows).toBe(1);
		expect(result.records).toHaveLength(2);

		expect(result.records[0].abn).toBe('51800000291');
		expect(result.records[0].legalName).toBe('Riverina Hub, Inc.');
		expect(result.records[0].charitySize).toBe('Small');
		expect(result.records[0].operatingStates).toEqual(['NSW']);
		expect(result.records[0].operatesOverseas).toBe(false);
		expect(result.records[0].pbi).toBe(true);
		expect(result.records[0].purposes).toContain('Advancing education');
		expect(result.records[0].beneficiaries).toContain('Youth (15–24)');

		expect(result.records[1].operatesOverseas).toBe(true);
		expect(result.records[1].operatingStates).toEqual(['VIC']);
	});

	it('maps official ACNC Promoting_or_protecting_human_rights and reconciliation double-underscore headers', () => {
		const csv = [
			'ABN,Charity_Legal_Name,Promoting_or_protecting_human_rights,Promoting_reconciliation__mutual_respect_and_tolerance',
			'51800000291,Rights & Reconciliation Demo,Y,Y'
		].join('\n');

		const result = parseAcncCsv(csv);
		expect(result.records).toHaveLength(1);
		expect(result.records[0].purposes).toContain('Promoting or protecting human rights');
		expect(result.records[0].purposes).toContain(
			'Promoting reconciliation, mutual respect and tolerance'
		);
	});
});
