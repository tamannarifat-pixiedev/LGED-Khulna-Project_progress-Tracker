import { Project } from '../types';
import { KBS_PART1 } from './kbsPart1';
import { KBS_PART2 } from './kbsPart2';
import { KBS_PART3 } from './kbsPart3';
import { KBS_PART4 } from './kbsPart4';

export const KBSRIDP_SCHEMES = [
  ...KBS_PART1,
  ...KBS_PART2,
  ...KBS_PART3,
  ...KBS_PART4,
];

export const KBSRIDP_PROJECT: Project = {
  id: 'proj-kbsridp',
  code: '05',
  shortName: 'KBS-RIDP',
  fullName: 'Khulna, Bagerhat & Satkhira Rural Infrastructure Development Project (KBS-RIDP)',
  district: 'Khulna',
  reportingMonth: 'October / 2026',
  financialYear: 'FY 2026-2027',
  currencyUnit: 'BDT',
  groupingLabel: 'Upazila',
  description: 'Comprehensive Upazila-wise progress report covering Upazila Roads, Union Roads, Village Roads, HBB Roads, Bridges, Culverts, Ghatlas, Hat-Bazars & Maintenance in Khulna District.',
  schemes: KBSRIDP_SCHEMES,
  updatedAt: '2026-11-28T12:33:00Z',
};
