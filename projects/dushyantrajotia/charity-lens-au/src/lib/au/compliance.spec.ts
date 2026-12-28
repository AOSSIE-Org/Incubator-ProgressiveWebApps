import { describe, expect, it } from 'vitest';
import { getApplicableRules } from './compliance';

describe('ACNC deterministic compliance rules', () => {
	it('selects size-specific financial reporting rules for Small, Medium, and Large charities', () => {
		const smallIds = getApplicableRules({ charitySize: 'Small', operatesOverseas: false }).map(
			(r) => r.id
		);
		expect(smallIds).toContain('fin-small-records');
		expect(smallIds).not.toContain('fin-medium-review');
		expect(smallIds).not.toContain('fin-large-audit');
		expect(smallIds).not.toContain('overseas-external-conduct');

		const mediumIds = getApplicableRules({ charitySize: 'Medium', operatesOverseas: false }).map(
			(r) => r.id
		);
		expect(mediumIds).toContain('fin-medium-review');
		expect(mediumIds).not.toContain('fin-small-records');

		const largeIds = getApplicableRules({ charitySize: 'Large', operatesOverseas: true }).map(
			(r) => r.id
		);
		expect(largeIds).toContain('fin-large-audit');
		expect(largeIds).toContain('overseas-external-conduct');
	});

	it('exempts Basic Religious Charities from governance standards and financial reports while keeping AIS', () => {
		const brcIds = getApplicableRules({
			charitySize: 'Large',
			operatesOverseas: false,
			isBasicReligiousCharity: true
		}).map((r) => r.id);
		expect(brcIds).toContain('ais-submission');
		expect(brcIds).not.toContain('fin-large-audit');
		expect(brcIds).not.toContain('gov-1-purpose');
	});
});
