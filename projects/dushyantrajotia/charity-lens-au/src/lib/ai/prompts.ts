import { formatAbn } from '../au/abn';
import type {
	CharityRecord,
	ComplianceCheckState,
	DonationEntry,
	GrantEntry,
	SeifaLgaRecord,
	VolunteerEntry
} from '../au/types';

export type DraftTaskKind = 'grant_response' | 'board_brief' | 'acquittal_summary';

export interface GroundedPromptInput {
	task: DraftTaskKind;
	charity: CharityRecord;
	seifa: SeifaLgaRecord | null;
	volunteers: VolunteerEntry[];
	donations: DonationEntry[];
	grants: GrantEntry[];
	compliance: ComplianceCheckState[];
	targetGrantQuestion: string;
	roughNotes: string;
}

export function buildGroundedPrompt(input: GroundedPromptInput): {
	systemPrompt: string;
	userPrompt: string;
} {
	const totalVolunteerHours = input.volunteers.reduce((acc, v) => acc + v.hours, 0);
	const totalDonationsAud = input.donations.reduce((acc, d) => acc + d.amountAud, 0);
	const totalAwardedAud = input.grants.reduce((acc, g) => acc + g.awardedAud, 0);
	const totalSpentAud = input.grants.reduce((acc, g) => acc + g.spentAud, 0);
	const completedCompliance = input.compliance.filter((c) => c.status === 'done').length;

	const systemPrompt = [
		'You are CharityLens AU, an Australian not-for-profit compliance and grant drafting assistant.',
		'STRICT GROUNDING RULES:',
		'1. Use ONLY the verified charity profile, ABS SEIFA data, local ledger totals, and user notes supplied below.',
		'2. NEVER invent ABN status, DGR endorsement, funding amounts, beneficiary counts, or ACNC legal exemptions.',
		'3. Whenever a specific fact, metric, or evidence item is missing, insert an explicit [VERIFY: <what is needed>] tag.',
		'4. Write in plain, clear Australian English suitable for volunteer committee members and grant assessors.'
	].join('\n');

	const profileBlock = [
		`Charity Legal Name: ${input.charity.legalName}`,
		`ABN: ${formatAbn(input.charity.abn)}`,
		`ACNC Size Tier: ${input.charity.charitySize}`,
		`Location: ${input.charity.townCity || 'Unknown'}, ${input.charity.state} ${input.charity.postcode}`,
		`Operating States: ${input.charity.operatingStates.join(', ') || 'Not specified'}`,
		`PBI Flag: ${input.charity.pbi ? 'Yes' : 'No / Unverified'} | HPC Flag: ${input.charity.hpc ? 'Yes' : 'No / Unverified'}`,
		`Purposes: ${input.charity.purposes.join('; ') || 'Not specified'}`,
		`Beneficiaries: ${input.charity.beneficiaries.join('; ') || 'Not specified'}`
	].join('\n');

	const seifaBlock =
		input.seifa &&
		input.seifa.irsdScore !== null &&
		input.seifa.irsdDecile !== null &&
		input.seifa.irsadScore !== null &&
		input.seifa.irsadDecile !== null
			? `ABS SEIFA 2021 LGA (${input.seifa.lgaName}, ${input.seifa.state}): IRSD Score ${input.seifa.irsdScore} (Decile ${input.seifa.irsdDecile}/10), IRSAD Score ${input.seifa.irsadScore} (Decile ${input.seifa.irsadDecile}/10).`
			: 'ABS SEIFA LGA context: Not matched or incomplete locally — insert [VERIFY: local LGA socio-economic data] if needed.';

	const ledgerBlock = [
		`Local Ledger Summary (from user IndexedDB workspace):`,
		`- Logged volunteer entries: ${input.volunteers.length} (${totalVolunteerHours.toFixed(1)} total hours)`,
		`- Logged donations/receipts: ${input.donations.length} ($${totalDonationsAud.toFixed(2)} AUD)`,
		`- Tracked grants: ${input.grants.length} (Awarded $${totalAwardedAud.toFixed(2)} AUD | Spent $${totalSpentAud.toFixed(2)} AUD)`,
		`- Compliance checklist items marked done: ${completedCompliance}`
	].join('\n');

	const taskDirective =
		input.task === 'grant_response'
			? `Task: Draft a concise, well-structured grant application response addressing:\n"${input.targetGrantQuestion || 'Community need, organisational capacity, and measurable outcomes'}"`
			: input.task === 'board_brief'
				? 'Task: Draft a clear 1-page committee/board compliance & grant readiness summary with action items.'
				: 'Task: Draft a grant acquittal & impact summary reconciling local volunteer hours, spend vs. awarded funds, and outstanding evidence.';

	const userPrompt = [
		taskDirective,
		'',
		'--- VERIFIED CHARITY PROFILE ---',
		profileBlock,
		'',
		'--- LOCAL SOCIO-ECONOMIC CONTEXT ---',
		seifaBlock,
		'',
		'--- LOCAL LEDGER TOTALS ---',
		ledgerBlock,
		'',
		'--- VOLUNTEER / COORDINATOR NOTES ---',
		input.roughNotes.trim() || '(No additional notes provided.)'
	].join('\n');

	return { systemPrompt, userPrompt };
}
