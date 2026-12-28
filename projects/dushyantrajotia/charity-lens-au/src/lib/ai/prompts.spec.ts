import { describe, expect, it } from 'vitest';
import { SEED_CHARITIES, SEED_SEIFA } from '../au/seed-data';
import { buildGroundedPrompt } from './prompts';

describe('Grounded AI prompt builder', () => {
	it('injects verified charity profile, SEIFA deciles, and ledger totals with [VERIFY] guardrails', () => {
		const { systemPrompt, userPrompt } = buildGroundedPrompt({
			task: 'grant_response',
			charity: SEED_CHARITIES[0],
			seifa: SEED_SEIFA[0],
			volunteers: [
				{
					id: 'v1',
					charityAbn: SEED_CHARITIES[0].abn,
					date: '2026-12-01',
					volunteerName: 'Alex',
					role: 'Driver',
					program: 'Meals',
					hours: 6.5,
					notes: ''
				}
			],
			donations: [
				{
					id: 'd1',
					charityAbn: SEED_CHARITIES[0].abn,
					date: '2026-12-02',
					donorOrSource: 'Community Raffle',
					kind: 'cash',
					amountAud: 450,
					receiptRef: 'R-01',
					notes: ''
				}
			],
			grants: [],
			compliance: [],
			targetGrantQuestion: 'Explain local community need.',
			roughNotes: 'Weekly volunteer meal delivery.'
		});

		expect(systemPrompt).toContain('[VERIFY:');
		expect(userPrompt).toContain('51 800 000 291');
		expect(userPrompt).toContain('Wagga Wagga');
		expect(userPrompt).toContain('6.5 total hours');
		expect(userPrompt).toContain('$450.00 AUD');
		expect(userPrompt).toContain('Weekly volunteer meal delivery.');
	});
});
