import type { CharityRecord, SeifaLgaRecord } from './types';

/**
 * Curated offline sample records using valid ATO-checksum ABNs and clearly labelled
 * illustrative Australian community-group profiles (no third-party charity trademarks).
 * Users can import the full ~60,000-charity ACNC `datadotgov_main.csv` in Open Data.
 */
export const SEED_CHARITIES: CharityRecord[] = [
	{
		abn: '51800000291',
		legalName: 'Sample Riverina Volunteer Neighbourhood Hub Inc.',
		otherNames: 'Sample Offline Profile — Riverina Hub',
		charitySize: 'Small',
		registrationDate: '2018-07-01',
		status: 'Registered',
		townCity: 'Wagga Wagga',
		state: 'NSW',
		postcode: '2650',
		website: '',
		operatingStates: ['NSW'],
		operatesOverseas: false,
		purposes: ['Advancing social or public welfare', 'Advancing education'],
		beneficiaries: ['Rural/regional/remote communities', 'Older people (65+)', 'Youth (15–24)'],
		pbi: true,
		hpc: false,
		lgaName: 'Wagga Wagga',
		source: 'seed'
	},
	{
		abn: '51800000340',
		legalName: 'Sample Western Plains Food & Youth Pantry Ltd',
		otherNames: 'Sample Offline Profile — Western Plains',
		charitySize: 'Medium',
		registrationDate: '2016-03-14',
		status: 'Registered',
		townCity: 'Sunshine',
		state: 'VIC',
		postcode: '3020',
		website: '',
		operatingStates: ['VIC'],
		operatesOverseas: false,
		purposes: ['Advancing social or public welfare', 'Advancing health'],
		beneficiaries: [
			'Financially disadvantaged people',
			'Migrants, refugees or asylum seekers',
			'Youth (15–24)'
		],
		pbi: true,
		hpc: false,
		lgaName: 'Brimbank',
		source: 'seed'
	},
	{
		abn: '51800000372',
		legalName: 'Sample Cape & Reef Habitat Care Association Inc.',
		otherNames: 'Sample Offline Profile — Reef Care',
		charitySize: 'Small',
		registrationDate: '2020-02-10',
		status: 'Registered',
		townCity: 'Townsville',
		state: 'QLD',
		postcode: '4810',
		website: '',
		operatingStates: ['QLD'],
		operatesOverseas: false,
		purposes: ['Advancing natural environment', 'Advancing education'],
		beneficiaries: ['General community in Australia', 'Rural/regional/remote communities'],
		pbi: false,
		hpc: false,
		lgaName: 'Townsville',
		source: 'seed'
	},
	{
		abn: '51800000421',
		legalName: 'Sample Wheatbelt Emergency Relief Collective Inc.',
		otherNames: 'Sample Offline Profile — Wheatbelt Relief',
		charitySize: 'Small',
		registrationDate: '2014-11-05',
		status: 'Registered',
		townCity: 'Northam',
		state: 'WA',
		postcode: '6401',
		website: '',
		operatingStates: ['WA'],
		operatesOverseas: false,
		purposes: ['Advancing social or public welfare'],
		beneficiaries: [
			'Rural/regional/remote communities',
			'Victims of disaster',
			'People at risk of homelessness'
		],
		pbi: true,
		hpc: false,
		lgaName: 'Northam',
		source: 'seed'
	},
	{
		abn: '51800000453',
		legalName: 'Sample Northern Suburbs Community Health Alliance Ltd',
		otherNames: 'Sample Offline Profile — Northern Health',
		charitySize: 'Large',
		registrationDate: '2012-12-03',
		status: 'Registered',
		townCity: 'Elizabeth',
		state: 'SA',
		postcode: '5112',
		website: '',
		operatingStates: ['SA'],
		operatesOverseas: false,
		purposes: ['Advancing health', 'Advancing social or public welfare'],
		beneficiaries: [
			'People with disabilities',
			'Older people (65+)',
			'Financially disadvantaged people'
		],
		pbi: true,
		hpc: true,
		lgaName: 'Playford',
		source: 'seed'
	},
	{
		abn: '51800000485',
		legalName: 'Sample Derwent Volunteer Literacy Network Inc.',
		otherNames: 'Sample Offline Profile — Derwent Literacy',
		charitySize: 'Small',
		registrationDate: '2019-08-22',
		status: 'Registered',
		townCity: 'Glenorchy',
		state: 'TAS',
		postcode: '7010',
		website: '',
		operatingStates: ['TAS'],
		operatesOverseas: false,
		purposes: ['Advancing education'],
		beneficiaries: ['Children (under 15)', 'Youth (15–24)', 'Migrants, refugees or asylum seekers'],
		pbi: false,
		hpc: false,
		lgaName: 'Glenorchy',
		source: 'seed'
	},
	{
		abn: '51800000502',
		legalName: 'Sample Canberra Youth Digital Inclusion Society Inc.',
		otherNames: 'Sample Offline Profile — ACT Youth Inclusion',
		charitySize: 'Small',
		registrationDate: '2021-05-19',
		status: 'Registered',
		townCity: 'Belconnen',
		state: 'ACT',
		postcode: '2617',
		website: '',
		operatingStates: ['ACT', 'NSW'],
		operatesOverseas: false,
		purposes: ['Advancing education', 'Promoting or protecting human rights'],
		beneficiaries: ['Youth (15–24)', 'People with disabilities'],
		pbi: false,
		hpc: false,
		lgaName: 'Unincorporated ACT',
		source: 'seed'
	},
	{
		abn: '51800000534',
		legalName: 'Sample Top End Remote Outreach & Aid Foundation Ltd',
		otherNames: 'Sample Offline Profile — Top End Outreach',
		charitySize: 'Medium',
		registrationDate: '2015-09-30',
		status: 'Registered',
		townCity: 'Palmerston',
		state: 'NT',
		postcode: '0830',
		website: '',
		operatingStates: ['NT'],
		operatesOverseas: true,
		purposes: [
			'Advancing social or public welfare',
			'Promoting reconciliation, mutual respect and tolerance'
		],
		beneficiaries: [
			'Aboriginal and Torres Strait Islander peoples',
			'Rural/regional/remote communities'
		],
		pbi: true,
		hpc: false,
		lgaName: 'Palmerston',
		source: 'seed'
	}
];

/**
 * Sample ABS SEIFA 2021 LGA-level socio-economic deciles matching the seed postcodes
 * (illustrative reference snapshot; users can import official ABS SEIFA CSVs in Open Data).
 */
export const SEED_SEIFA: SeifaLgaRecord[] = [
	{
		lgaCode: '17750',
		lgaName: 'Wagga Wagga',
		state: 'NSW',
		irsdScore: 982,
		irsdDecile: 5,
		irsadScore: 969,
		irsadDecile: 5,
		ierDecile: 5,
		ieoDecile: 5,
		postcodes: ['2650']
	},
	{
		lgaCode: '21180',
		lgaName: 'Brimbank',
		state: 'VIC',
		irsdScore: 916,
		irsdDecile: 2,
		irsadScore: 929,
		irsadDecile: 3,
		ierDecile: 3,
		ieoDecile: 3,
		postcodes: ['3020', '3021', '3022']
	},
	{
		lgaCode: '37010',
		lgaName: 'Townsville',
		state: 'QLD',
		irsdScore: 977,
		irsdDecile: 5,
		irsadScore: 966,
		irsadDecile: 5,
		ierDecile: 5,
		ieoDecile: 5,
		postcodes: ['4810', '4811', '4814']
	},
	{
		lgaCode: '56730',
		lgaName: 'Northam',
		state: 'WA',
		irsdScore: 938,
		irsdDecile: 3,
		irsadScore: 921,
		irsadDecile: 2,
		ierDecile: 3,
		ieoDecile: 2,
		postcodes: ['6401']
	},
	{
		lgaCode: '45680',
		lgaName: 'Playford',
		state: 'SA',
		irsdScore: 858,
		irsdDecile: 1,
		irsadScore: 853,
		irsadDecile: 1,
		ierDecile: 1,
		ieoDecile: 1,
		postcodes: ['5112', '5113', '5114']
	},
	{
		lgaCode: '62610',
		lgaName: 'Glenorchy',
		state: 'TAS',
		irsdScore: 907,
		irsdDecile: 2,
		irsadScore: 896,
		irsadDecile: 2,
		ierDecile: 2,
		ieoDecile: 2,
		postcodes: ['7010', '7011']
	},
	{
		lgaCode: '89399',
		lgaName: 'Unincorporated ACT',
		state: 'ACT',
		irsdScore: 1084,
		irsdDecile: 10,
		irsadScore: 1106,
		irsadDecile: 10,
		ierDecile: 9,
		ieoDecile: 10,
		postcodes: ['2617', '2601', '2602']
	},
	{
		lgaCode: '72800',
		lgaName: 'Palmerston',
		state: 'NT',
		irsdScore: 974,
		irsdDecile: 4,
		irsadScore: 973,
		irsadDecile: 5,
		ierDecile: 5,
		ieoDecile: 4,
		postcodes: ['0830']
	}
];
