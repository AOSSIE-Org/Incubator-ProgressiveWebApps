import { toCsv } from '../storage/db';
import type { ComplianceCheckState, DonationEntry, GrantEntry, VolunteerEntry } from './types';

export function buildSampleAcncCsv(): string {
	return toCsv(
		[
			'ABN',
			'Charity_Legal_Name',
			'Other_Organisation_Names',
			'Charity_Size',
			'Registration_Date',
			'Status',
			'Town_City',
			'State',
			'Postcode',
			'Operates_in_NSW',
			'Operates_in_VIC',
			'Operates_in_QLD',
			'Operating_Countries',
			'Advancing_Social_or_Public_Welfare',
			'Advancing_Education',
			'Youth',
			'Rural_Regional_Remote_Communities',
			'PBI',
			'HPC'
		],
		[
			[
				'51800000566',
				'Sample Murray Community Transport Co-op Ltd',
				'Murray Ride Share Demo',
				'Small',
				'2019-04-12',
				'Registered',
				'Albury',
				'NSW',
				'2640',
				'Y',
				'Y',
				'N',
				'Australia',
				'Y',
				'N',
				'N',
				'Y',
				'Y',
				'N'
			],
			[
				'51800000598',
				'Sample Gippsland Bushfire Recovery Volunteers Inc.',
				'Gippsland Recovery Demo',
				'Medium',
				'2020-06-18',
				'Registered',
				'Bairnsdale',
				'VIC',
				'3875',
				'N',
				'Y',
				'N',
				'Australia',
				'Y',
				'Y',
				'Y',
				'Y',
				'Y',
				'N'
			]
		]
	);
}

export function buildSampleSeifaCsv(): string {
	return toCsv(
		[
			'LGA_CODE_2021',
			'LGA_NAME_2021',
			'State',
			'IRSD_Score',
			'IRSD_Decile',
			'IRSAD_Score',
			'IRSAD_Decile',
			'Postcodes'
		],
		[
			['10050', 'Albury', 'NSW', 964, 4, 954, 4, '2640;2641'],
			['22110', 'East Gippsland', 'VIC', 936, 3, 924, 3, '3875;3880']
		]
	);
}

export const DEMO_VOLUNTEERS: Omit<VolunteerEntry, 'charityAbn'>[] = [
	{
		id: 'demo-vol-1',
		date: '2026-12-05',
		volunteerName: 'Samira Patel',
		role: 'Pantry Coordinator',
		program: 'Tuesday Food Relief',
		hours: 6.5,
		notes: 'Sorted regional produce delivery and roster.'
	},
	{
		id: 'demo-vol-2',
		date: '2026-12-12',
		volunteerName: 'Liam O’Connor',
		role: 'Treasurer (Volunteer)',
		program: 'Governance & Acquittals',
		hours: 4.0,
		notes: 'Reconciled bank receipts for Q4 grant acquittal.'
	},
	{
		id: 'demo-vol-3',
		date: '2026-12-19',
		volunteerName: 'Mei-Ling Tan',
		role: 'Driver',
		program: 'Elder Meal Delivery',
		hours: 5.5,
		notes: '18 rural home deliveries completed.'
	}
];

export const DEMO_DONATIONS: Omit<DonationEntry, 'charityAbn'>[] = [
	{
		id: 'demo-don-1',
		date: '2026-12-01',
		donorOrSource: 'Local Rotary Community Raffle',
		kind: 'cash',
		amountAud: 850,
		receiptRef: 'RCP-2026-041',
		notes: 'Unrestricted local pantry support'
	},
	{
		id: 'demo-don-2',
		date: '2026-12-10',
		donorOrSource: 'Regional Cold-Chain Grant (Tranche 1)',
		kind: 'grant_receipt',
		amountAud: 4500,
		receiptRef: 'GR-2026-008',
		notes: 'Restricted to commercial fridge purchase'
	}
];

export const DEMO_GRANTS: Omit<GrantEntry, 'charityAbn'>[] = [
	{
		id: 'demo-grant-1',
		title: 'Community Pantry Cold-Storage Upgrade',
		funder: 'Regional Infrastructure Micro-Grants',
		jurisdiction: 'NSW',
		status: 'active',
		dueDate: '2026-10-15',
		acquittalDate: '2027-03-31',
		requestedAud: 5000,
		awardedAud: 4500,
		spentAud: 3890,
		evidenceNotes: 'Supplier invoice #INV-774 ($3,550 fridge) + electrician safety cert ($340).'
	}
];

export const DEMO_COMPLIANCE: Omit<ComplianceCheckState, 'id' | 'charityAbn'>[] = [
	{
		ruleId: 'ais-submission',
		status: 'in_progress',
		evidenceNote: 'Draft figures prepared by volunteer treasurer; awaiting Jan committee sign-off.',
		updatedAt: '2026-12-20T09:00:00.000Z'
	},
	{
		ruleId: 'gov-1-purpose',
		status: 'done',
		evidenceNote: 'Constitution clause 3 reviewed at 2026 AGM (minutes item 2.1).',
		updatedAt: '2026-12-18T09:00:00.000Z'
	}
];
