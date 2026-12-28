import { describe, expect, it } from 'vitest';
import { escapeCsvCell, validateWorkspaceBackup } from './db';

describe('Storage security & backup validation', () => {
	it('neutralises spreadsheet formula injection in text cells while preserving negative numbers', () => {
		expect(escapeCsvCell('=CMD()')).toBe("'=CMD()");
		expect(escapeCsvCell('+1+2')).toBe("'+1+2");
		expect(escapeCsvCell('-SUM(A1:A2)')).toBe("'-SUM(A1:A2)");
		expect(escapeCsvCell('@SUM(1,2)')).toBe('"\'@SUM(1,2)"');
		expect(escapeCsvCell(-42.5)).toBe('-42.5');
		expect(escapeCsvCell('Normal Note')).toBe('Normal Note');
	});

	it('rejects incomplete backups missing expected collections', () => {
		expect(() => validateWorkspaceBackup({ schemaVersion: 1 })).toThrow(/Incomplete backup file/);
		expect(() =>
			validateWorkspaceBackup({
				schemaVersion: 1,
				compliance: [],
				volunteers: [{ id: 'v1' }],
				donations: [],
				grants: []
			})
		).toThrow(/Invalid volunteer record/);
	});
});
