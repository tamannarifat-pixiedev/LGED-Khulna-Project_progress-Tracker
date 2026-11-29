import { Project } from '../types';
import { VRRP_PROJECT } from './vrrpData';
import { KDRIDP_PROJECT } from './kdridpData';
import { KBSRIDP_PROJECT } from './kbsridpData';
import { CAFDRIRP_PROJECT } from './cafdrirpData';
import { UHBP_PROJECT } from './uhbpData';
import { CIBRR_PROJECT } from './cibrrData';
import { UTMIDP_PROJECT } from './utmidpData';
import { IPCP_PROJECT } from './ipcpData';
import { CRMIDP_PROJECT } from './crmidpData';

export const INITIAL_PROJECTS: Project[] = [
  VRRP_PROJECT,
  KDRIDP_PROJECT,
  KBSRIDP_PROJECT,
  CAFDRIRP_PROJECT,
  UHBP_PROJECT,
  CIBRR_PROJECT,
  UTMIDP_PROJECT,
  IPCP_PROJECT,
  CRMIDP_PROJECT,
];
