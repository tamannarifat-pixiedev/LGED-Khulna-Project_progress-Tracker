export type CurrencyUnit = 'BDT' | 'Lakh';

export type SchemeStatus =
  | 'Completed'
  | 'In Progress'
  | 'Time Expired'
  | 'Cancelled'
  | 'Not Started';

export interface SchemeRow {
  id: string;
  slNo: string;
  groupName: string; // Upazila (VRRP, KBS-RIDP) or Work Category (KDRIDP)
  subGroup?: string; // Road/Work type inside Upazila (e.g. Union Road, Village Road, Bridge)
  financialYear?: string;
  approvalDate?: string;
  packageNo: string;
  tenderId?: string;
  schSlNo?: string;
  roadId: string;
  schemeName: string;
  contractor: string;
  startChainage?: string;
  endChainage?: string;
  lengthKm: number; // km (for VRRP effective m / 1000 or KDRIDP/KBS km)
  lengthM: number; // meters (for bridges/culverts/chainage length)
  nos: number; // count (buildings, hats, ghats)
  estimatedCost: number;
  contractAmount: number;
  lessAbovePct?: string;
  amountPaid: number;
  remainingPayment: number;
  workStartDate: string;
  workCompletionDate: string;
  revisedCompletionDate?: string;
  actualCompletionDate?: string;
  billType?: string;
  physicalProgress: number; // 0 - 100
  financialProgress: number; // 0 - 100
  status: SchemeStatus;
  remarks: string;
  departmentalMaterial?: number;
  /** Name of the person who last changed this row (written into the sheet). */
  updatedByName?: string;
  /** When this row was last changed (written into the sheet). */
  updatedAt?: string;
}

export interface FundEntry {
  id: string;
  date: string;
  amount: number;
  note?: string;
}

export interface Project {
  id: string;
  code: string;
  shortName: string;
  fullName: string;
  district: string;
  reportingMonth: string;
  financialYear: string;
  currencyUnit: CurrencyUnit;
  groupingLabel: 'Upazila' | 'Component' | 'Category';
  description?: string;
  schemes: SchemeRow[];
  fundEntries?: FundEntry[];
  cashInHand?: number;
  updatedAt: string;
  /** Name of the person who last changed this project. */
  updatedByName?: string;
}

export interface ProjectPreset {
  code: string;
  shortName: string;
  fullName: string;
  defaultUnit: CurrencyUnit;
  groupingLabel: 'Upazila' | 'Component' | 'Category';
}

export const KNOWN_PROJECT_PRESETS: ProjectPreset[] = [
  {
    code: '06',
    shortName: 'CAFDRIRP',
    fullName: 'Coastal Area Flood Damage Rehabilitation & Infrastructure Reconstruction Project (CAFDRIRP)',
    defaultUnit: 'Lakh',
    groupingLabel: 'Component',
  },
  {
    code: '07',
    shortName: 'UHBP',
    fullName: 'Upazila & Union Parishad Complex / Bridge Project (UHBP)',
    defaultUnit: 'Lakh',
    groupingLabel: 'Upazila',
  },
  {
    code: '08',
    shortName: 'CIBRR',
    fullName: 'Construction of Important Bridges on Rural Roads (CIBRR)',
    defaultUnit: 'Lakh',
    groupingLabel: 'Upazila',
  },
  {
    code: '09',
    shortName: 'UTMIDP',
    fullName: 'Upazila Town (Non-Municipal) Master Plan Preparation and Basic Infrastructure Development Project (UTMIDP) (1st Revised)',
    defaultUnit: 'BDT',
    groupingLabel: 'Component',
  },
  {
    code: '12',
    shortName: 'IPCP',
    fullName: 'Improvement of Pond, Canals Across the Country Project (IPCP)',
    defaultUnit: 'BDT',
    groupingLabel: 'Upazila',
  },
  {
    code: '17',
    shortName: 'CRMIDP',
    fullName: 'Coastal Region Market Infrastructure Development Project (CRMIDP)',
    defaultUnit: 'BDT',
    groupingLabel: 'Upazila',
  },
  {
    code: '18',
    shortName: 'MVMT',
    fullName: 'Rural Transport & Market Maintenance Project (MVMT)',
    defaultUnit: 'Lakh',
    groupingLabel: 'Upazila',
  },
  {
    code: '19',
    shortName: 'TULO-2',
    fullName: 'Teesta / Local Infrastructure Project Phase-2 (TULO-2)',
    defaultUnit: 'Lakh',
    groupingLabel: 'Upazila',
  },
  {
    code: '20',
    shortName: 'CIBRR-2',
    fullName: 'Construction of Important Bridges on Rural Roads Phase-2 (CIBRR-2)',
    defaultUnit: 'Lakh',
    groupingLabel: 'Upazila',
  },
];
