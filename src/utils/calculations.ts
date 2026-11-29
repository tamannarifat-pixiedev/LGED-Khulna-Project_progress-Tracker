import { CurrencyUnit, Project, SchemeRow, SchemeStatus } from '../types';

export interface ProjectSummary {
  totalSchemes: number;
  completedCount: number;
  inProgressCount: number;
  delayedCount: number;
  cancelledCount: number;
  notStartedCount: number;
  totalLengthKm: number;
  totalLengthM: number;
  totalNos: number;
  totalEstimatedCost: number;
  totalContractAmount: number;
  totalAmountPaid: number;
  totalRemainingPayment: number;
  avgPhysicalProgress: number;
  weightedFinancialProgress: number;
}

export function formatCurrency(amount: number, unit: CurrencyUnit): string {
  if (!Number.isFinite(amount)) return '0.00';
  if (unit === 'Lakh') {
    return `${amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} Lac`;
  }
  return `৳ ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPlainNumber(amount: number, decimals = 2): string {
  if (!Number.isFinite(amount)) return '0';
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function deriveStatusFromRow(row: Pick<SchemeRow, 'physicalProgress' | 'status' | 'remarks'>): SchemeStatus {
  const remarksLower = (row.remarks || '').toLowerCase();
  if (
    row.status === 'Cancelled' ||
    remarksLower.includes('cancel') ||
    remarksLower.includes('বাতিল')
  ) {
    return 'Cancelled';
  }
  if (row.status === 'Time Expired') return 'Time Expired';
  if (row.physicalProgress >= 100) return 'Completed';
  if (row.physicalProgress <= 0) return 'Not Started';
  return 'In Progress';
}

export function computeSummary(schemes: SchemeRow[]): ProjectSummary {
  const totalSchemes = schemes.length;
  let completedCount = 0;
  let inProgressCount = 0;
  let delayedCount = 0;
  let cancelledCount = 0;
  let notStartedCount = 0;
  let totalLengthKm = 0;
  let totalLengthM = 0;
  let totalNos = 0;
  let totalEstimatedCost = 0;
  let totalContractAmount = 0;
  let totalAmountPaid = 0;
  let totalRemainingPayment = 0;
  let physicalWeightedSum = 0;
  let physicalWeightTotal = 0;
  let physicalSimpleSum = 0;

  for (const s of schemes) {
    if (s.status === 'Completed') completedCount++;
    else if (s.status === 'Time Expired') delayedCount++;
    else if (s.status === 'Cancelled') cancelledCount++;
    else if (s.status === 'Not Started') notStartedCount++;
    else inProgressCount++;

    totalLengthKm += Number(s.lengthKm) || 0;
    totalLengthM += Number(s.lengthM) || 0;
    totalNos += Number(s.nos) || 0;
    totalEstimatedCost += Number(s.estimatedCost) || 0;
    totalContractAmount += Number(s.contractAmount) || 0;
    totalAmountPaid += Number(s.amountPaid) || 0;
    totalRemainingPayment += Number(s.remainingPayment) || 0;

    const weight = Number(s.contractAmount) || Number(s.estimatedCost) || 1;
    if (s.status !== 'Cancelled') {
      physicalWeightedSum += (Number(s.physicalProgress) || 0) * weight;
      physicalWeightTotal += weight;
      physicalSimpleSum += Number(s.physicalProgress) || 0;
    }
  }

  const activeCount = Math.max(1, totalSchemes - cancelledCount);
  const avgPhysicalProgress =
    physicalWeightTotal > 0
      ? Math.round((physicalWeightedSum / physicalWeightTotal) * 10) / 10
      : Math.round((physicalSimpleSum / activeCount) * 10) / 10;

  const weightedFinancialProgress =
    totalContractAmount > 0
      ? Math.round((totalAmountPaid / totalContractAmount) * 1000) / 10
      : 0;

  return {
    totalSchemes,
    completedCount,
    inProgressCount,
    delayedCount,
    cancelledCount,
    notStartedCount,
    totalLengthKm: Math.round(totalLengthKm * 1000) / 1000,
    totalLengthM: Math.round(totalLengthM * 100) / 100,
    totalNos,
    totalEstimatedCost: Math.round(totalEstimatedCost * 100) / 100,
    totalContractAmount: Math.round(totalContractAmount * 100) / 100,
    totalAmountPaid: Math.round(totalAmountPaid * 100) / 100,
    totalRemainingPayment: Math.round(totalRemainingPayment * 100) / 100,
    avgPhysicalProgress: Math.min(100, Math.max(0, avgPhysicalProgress)),
    weightedFinancialProgress: Math.min(100, Math.max(0, weightedFinancialProgress)),
  };
}

export function groupSchemesBy(schemes: SchemeRow[]): Array<{ groupName: string; rows: SchemeRow[]; summary: ProjectSummary }> {
  const map = new Map<string, SchemeRow[]>();
  for (const row of schemes) {
    const key = row.groupName?.trim() || 'General';
    const existing = map.get(key);
    if (existing) existing.push(row);
    else map.set(key, [row]);
  }
  return Array.from(map.entries()).map(([groupName, rows]) => ({
    groupName,
    rows,
    summary: computeSummary(rows),
  }));
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getProjectCompletionLabel(project: Project): string {
  const s = computeSummary(project.schemes);
  return `${s.completedCount}/${s.totalSchemes} completed`;
}
