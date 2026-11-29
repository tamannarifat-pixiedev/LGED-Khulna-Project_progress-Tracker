import { SchemeRow, SchemeStatus } from '../types';

export function makeKbsRow(
  id: string,
  slNo: string,
  groupName: string,
  subGroup: string,
  packageNo: string,
  tenderId: string,
  roadId: string,
  schemeName: string,
  lengthKm: number,
  lengthM: number,
  estimatedCost: number,
  departmentalMaterial: number,
  contractor: string,
  workStartDate: string,
  contractAmount: number,
  physicalProgress: number,
  workCompletionDate: string,
  revisedCompletionDate: string,
  amountPaid: number,
  remainingPayment: number,
  financialProgress: number,
  billType: string,
  remarks: string
): SchemeRow {
  const remLower = `${remarks} ${billType}`.toLowerCase();
  let status: SchemeStatus = 'In Progress';
  if (
    remLower.includes('cancel') ||
    remLower.includes('বাতিল') ||
    remLower.includes('অন্য প্রকল্প')
  ) {
    status = 'Cancelled';
  } else if (physicalProgress >= 100) {
    status = 'Completed';
  } else if (physicalProgress <= 0 && amountPaid <= 0) {
    status = 'Not Started';
  } else if (
    workCompletionDate &&
    workCompletionDate.includes('202') &&
    !workCompletionDate.includes('2026') &&
    !workCompletionDate.includes('.26') &&
    physicalProgress < 100
  ) {
    status = 'Time Expired';
  }

  return {
    id,
    slNo,
    groupName,
    subGroup,
    packageNo,
    tenderId,
    roadId,
    schemeName,
    contractor,
    lengthKm,
    lengthM,
    nos: subGroup === 'Hat-Bazar' || subGroup === 'Ghatla / Landing' ? 1 : 0,
    estimatedCost,
    contractAmount,
    amountPaid,
    remainingPayment,
    workStartDate,
    workCompletionDate,
    revisedCompletionDate,
    billType,
    physicalProgress,
    financialProgress,
    status,
    remarks,
    departmentalMaterial,
  };
}
