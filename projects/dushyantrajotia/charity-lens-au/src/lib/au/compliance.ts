import type { CharityRecord, CharitySize, ComplianceRule } from './types';

export interface SizeTierThreshold {
	size: CharitySize;
	revenueLabel: string;
	financialReportRequirement: string;
	aisRequirement: string;
}

export const SIZE_TIER_THRESHOLDS: Record<CharitySize, SizeTierThreshold> = {
	Small: {
		size: 'Small',
		revenueLabel: 'Annual revenue under $500,000',
		financialReportRequirement:
			'Financial report optional for ACNC (retain internal cashbooks/receipts for board & grant acquittals).',
		aisRequirement:
			'Annual Information Statement (AIS) required within 6 months of reporting period end.'
	},
	Medium: {
		size: 'Medium',
		revenueLabel: 'Annual revenue $500,000 to under $3,000,000',
		financialReportRequirement:
			'Annual financial report required and must be either reviewed or audited by a qualified practitioner.',
		aisRequirement:
			'Annual Information Statement (AIS) + reviewed/audited financial statements required.'
	},
	Large: {
		size: 'Large',
		revenueLabel: 'Annual revenue $3,000,000 or more',
		financialReportRequirement:
			'Annual financial report required and must be audited by a registered company auditor or authorised person.',
		aisRequirement: 'Annual Information Statement (AIS) + audited financial statements required.'
	},
	Unknown: {
		size: 'Unknown',
		revenueLabel: 'Size not listed in imported record',
		financialReportRequirement:
			'Confirm total annual revenue against ACNC tiers (< $500k Small, $500k–$3M Medium, >= $3M Large).',
		aisRequirement: 'All registered charities must submit an Annual Information Statement (AIS).'
	}
};

export const COMPLIANCE_RULES: ComplianceRule[] = [
	{
		id: 'ais-submission',
		category: 'ais',
		title: 'Submit Annual Information Statement (AIS)',
		summary:
			'Verify charity contact details, Responsible People list, main activities, and financial summary in the ACNC Charity Portal within 6 months of your financial year-end.',
		appliesToSizes: ['Small', 'Medium', 'Large', 'Unknown'],
		referenceLabel: 'ACNC Annual Information Statement guide',
		referenceUrl: 'https://www.acnc.gov.au/for-charities/annual-information-statement'
	},
	{
		id: 'fin-small-records',
		category: 'financial',
		title: 'Maintain 7-year operational & financial records (Small tier)',
		summary:
			'Even though Small charities (< $500k revenue) do not have to submit formal financial statements to ACNC, you must keep accurate financial and operational records for 7 years.',
		appliesToSizes: ['Small'],
		referenceLabel: 'ACNC record-keeping obligations',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/obligations-acnc/keep-records'
	},
	{
		id: 'fin-medium-review',
		category: 'financial',
		title: 'Prepare reviewed or audited annual financial report (Medium tier)',
		summary:
			'Medium charities ($500k–$3M revenue) must prepare general or special purpose financial statements reviewed or audited by a qualified reviewer/auditor.',
		appliesToSizes: ['Medium'],
		referenceLabel: 'ACNC Charity Size & Financial Reporting',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/obligations-acnc/reporting-annually-acnc/charity-size'
	},
	{
		id: 'fin-large-audit',
		category: 'financial',
		title: 'Prepare audited annual financial report (Large tier)',
		summary:
			'Large charities (>= $3M revenue) must prepare financial statements audited by a registered auditor and attach the signed audit report to the AIS.',
		appliesToSizes: ['Large'],
		referenceLabel: 'ACNC Charity Size & Financial Reporting',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/obligations-acnc/reporting-annually-acnc/charity-size'
	},
	{
		id: 'gov-1-purpose',
		category: 'governance',
		title: 'Governance Standard 1: Purposes and not-for-profit nature',
		summary:
			'Confirm governing document (constitution/rules) reflects current charitable purposes and prohibits distributing assets/income to members.',
		appliesToSizes: ['Small', 'Medium', 'Large', 'Unknown'],
		referenceLabel: 'ACNC Governance Standards',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/governance-hub/governance-standards'
	},
	{
		id: 'gov-2-accountability',
		category: 'governance',
		title: 'Governance Standard 2: Accountability to members',
		summary:
			'Hold required AGM / member updates and let members ask questions about operations and finances.',
		appliesToSizes: ['Small', 'Medium', 'Large', 'Unknown'],
		referenceLabel: 'ACNC Governance Standard 2',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/governance-hub/governance-standards'
	},
	{
		id: 'gov-3-laws',
		category: 'governance',
		title: 'Governance Standard 3: Compliance with Australian laws',
		summary:
			'Confirm no serious indictable offences or major statutory breaches (e.g., WHS, volunteer Working With Children Checks, privacy/fundraising acts).',
		appliesToSizes: ['Small', 'Medium', 'Large', 'Unknown'],
		referenceLabel: 'ACNC Governance Standard 3',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/governance-hub/governance-standards'
	},
	{
		id: 'gov-4-suitability',
		category: 'governance',
		title: 'Governance Standard 4: Suitability of Responsible People',
		summary:
			'Check that all board/committee members are not disqualified (ASIC/ACNC registers) and keep Responsible People records current.',
		appliesToSizes: ['Small', 'Medium', 'Large', 'Unknown'],
		referenceLabel: 'ACNC Governance Standard 4',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/governance-hub/governance-standards'
	},
	{
		id: 'gov-5-duties',
		category: 'governance',
		title: 'Governance Standard 5: Duties of Responsible People',
		summary:
			'Board/committee members act with care and diligence, disclose conflicts of interest in meeting minutes, and ensure the charity does not trade while insolvent.',
		appliesToSizes: ['Small', 'Medium', 'Large', 'Unknown'],
		referenceLabel: 'ACNC Governance Standard 5',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/governance-hub/governance-standards'
	},
	{
		id: 'gov-6-redress',
		category: 'governance',
		title: 'Governance Standard 6: Maintaining and enhancing public trust (Redress)',
		summary:
			'Verify eligibility/response obligations if the charity ever had institutional child abuse claims or National Redress Scheme notices.',
		appliesToSizes: ['Small', 'Medium', 'Large', 'Unknown'],
		referenceLabel: 'ACNC Governance Standard 6',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/governance-hub/governance-standards'
	},
	{
		id: 'fundraising-state',
		category: 'fundraising',
		title: 'Verify state/territory charitable fundraising authority',
		summary:
			'ACNC registration does not automatically grant state fundraising licences; verify local state authority rules if soliciting public donations.',
		appliesToSizes: ['Small', 'Medium', 'Large', 'Unknown'],
		referenceLabel: 'ACNC Fundraising across Australia',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/other-regulators/state-and-territory-regulators/fundraising'
	},
	{
		id: 'overseas-external-conduct',
		category: 'overseas',
		title: 'External Conduct Standards (overseas operations)',
		summary:
			'Required if sending funds, volunteers, or aid outside Australia: verify anti-fraud, third-party partner due diligence, and safeguarding records.',
		appliesToSizes: ['Small', 'Medium', 'Large', 'Unknown'],
		requiresOverseas: true,
		referenceLabel: 'ACNC External Conduct Standards',
		referenceUrl:
			'https://www.acnc.gov.au/for-charities/manage-your-charity/governance-hub/external-conduct-standards'
	}
];

export function getApplicableRules(
	charity: Pick<CharityRecord, 'charitySize' | 'operatesOverseas' | 'isBasicReligiousCharity'>
): ComplianceRule[] {
	return COMPLIANCE_RULES.filter((rule) => {
		if (
			charity.isBasicReligiousCharity &&
			(rule.category === 'financial' || rule.category === 'governance')
		) {
			return false;
		}
		const sizeMatch = rule.appliesToSizes.includes(charity.charitySize);
		const overseasMatch = rule.requiresOverseas ? charity.operatesOverseas : true;
		return sizeMatch && overseasMatch;
	});
}
