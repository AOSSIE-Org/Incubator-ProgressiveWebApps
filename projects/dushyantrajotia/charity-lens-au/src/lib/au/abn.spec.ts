import { describe, expect, it } from 'vitest';
import { formatAbn, isValidAbn, normalizeAbn } from './abn';
import { SEED_CHARITIES } from './seed-data';

describe('ABN validation and formatting', () => {
	it('accepts valid 11-digit ABNs with or without spaces', () => {
		expect(isValidAbn('51 824 753 556')).toBe(true);
		expect(isValidAbn('51800000291')).toBe(true);
	});

	it('rejects malformed or invalid-checksum ABNs', () => {
		expect(isValidAbn('')).toBe(false);
		expect(isValidAbn('1234567890')).toBe(false);
		expect(isValidAbn('01800000291')).toBe(false);
		expect(isValidAbn('51800000292')).toBe(false);
	});

	it('validates every ABN in the bundled offline seed dataset', () => {
		for (const charity of SEED_CHARITIES) {
			expect(isValidAbn(charity.abn)).toBe(true);
		}
	});

	it('normalizes and formats ABNs consistently', () => {
		expect(normalizeAbn('51-800 000 291')).toBe('51800000291');
		expect(formatAbn('51800000291')).toBe('51 800 000 291');
		expect(formatAbn('invalid')).toBe('invalid');
	});
});
