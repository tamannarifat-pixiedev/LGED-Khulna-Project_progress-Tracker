import { Project, SchemeRow, SchemeStatus } from '../types';

function makeCafRow(
  id: string,
  slNo: string,
  groupName: string,
  subGroup: string,
  roadId: string,
  schemeName: string,
  packageNo: string,
  tenderId: string,
  lengthKm: number,
  lengthM: number,
  nos: number,
  estimatedCost: number,
  contractor: string,
  workStartDate: string,
  contractAmount: number,
  physicalProgress: number,
  workCompletionDate: string,
  actualCompletionDate: string,
  billType: string,
  amountPaid: number,
  remainingPayment: number,
  financialProgress: number,
  remarks: string
): SchemeRow {
  const remLower = `${remarks} ${billType}`.toLowerCase();
  let status: SchemeStatus = 'In Progress';
  if (remLower.includes('cancel')) {
    status = 'Cancelled';
  } else if (physicalProgress >= 100) {
    status = 'Completed';
  } else if (
    physicalProgress === 0 &&
    amountPaid === 0 &&
    (remLower.includes('evaluation') || remLower.includes('tender opening'))
  ) {
    status = 'Not Started';
  } else if (
    workCompletionDate &&
    (workCompletionDate.includes('2025') ||
      workCompletionDate.includes('2024') ||
      workCompletionDate.includes('-25')) &&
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
    nos,
    estimatedCost,
    contractAmount,
    amountPaid,
    remainingPayment,
    workStartDate,
    workCompletionDate,
    actualCompletionDate,
    billType,
    physicalProgress,
    financialProgress,
    status,
    remarks,
  };
}

export const CAFDRIRP_SCHEMES: SchemeRow[] = [
  // 01. Rehabilitation of Upazila Road (SL 1 - 21)
  makeCafRow('caf-uz-1', '1', '01. Upazila Road', 'Koyra', '247532004', 'Rehabilitation Upazila HQ (Dighirpar)-Golkhali Road from Ch. 00-1210m Under Koyra Upazila', 'CAFDRIRP/Khul/UZR/W-07/2020-21', '596506', 1.210, 0, 0, 24.67, 'KM Maniruzzamman, Rupsa, Khulna', '10/21/2021', 23.43, 100, '3/27/2022', '25-02-2022', 'Final', 23.42, 0.01, 100, 'Final'),
  makeCafRow('caf-uz-2', '2', '01. Upazila Road', 'Koyra', '247532008', 'Rehabilitation Gilabari GC (Vandarpole)-Goraikhali GC (Koyra Portion) Road from Ch. 00-1510m', 'CAFDRIRP/Khul/UZR/ER/W-24/2023-24', '909943', 1.510, 0, 0, 65.78, 'M/S Jahingir Alam', '2/7/2024', 62.49, 100, '8/13/2024', '', 'Final', 62.47, 0.02, 100, 'Final'),
  makeCafRow('caf-uz-3', '3', '01. Upazila Road', 'Batiaghata', '247122002', 'Rehabilitation Elaipur R&H-Bhangonparhat GC Road from Ch. 2500-5800m Under Batiaghata', 'CAFDRIRP/Khul/UZR/W-03/2020-21', '596526', 3.300, 0, 0, 181.98, 'Md. Iqbal Jamaddar, Satkhira', '10/31/2021', 196.96, 100, '9/15/2022', '05-05-2022', 'Final', 196.88, 0.08, 100, 'Final'),
  makeCafRow('caf-uz-4', '4', '01. Upazila Road', 'Batiaghata', '247122004', 'Rehabilitation Hatbati Hat-Kutir Hat Road from Ch. 00-7725m Under Batiaghata', 'CAFDRIRP/Khul/UZR/W-04/2020-21', '596525', 7.725, 0, 0, 352.44, 'Md. Iqbal Jamaddar, Satkhira', '10/31/2021', 400.63, 100, '03-10-2022 Ext. 27-05-24', '5/27/2024', 'Final', 398.69, 1.95, 100, 'Final'),
  makeCafRow('caf-uz-5', '5', '01. Upazila Road', 'Batiaghata', '247122002', 'Rehabilitation Elaipur R&H-Bhangonparhat GC Road from Ch. 00-2500m Under Batiaghata', 'CAFDRIRP/Khul/UZR/ER/W-56/2026-27', '', 2.500, 0, 0, 204.13, '', '', 0, 0, '', '', '', 0, 0, 0, 'Evaluation Sent to HQ'),
  makeCafRow('caf-uz-6', '6', '01. Upazila Road', 'Terokhada', '247942004', 'Rehabilitation of Abduler more R&H-Majhirgati GC via Kola Bazar Road (Ch. 00-6080m)', 'CAFDRIRP/Khul/UZR/W-16/2022-23', '750839', 6.080, 0, 0, 252.78, 'M/S S. R. Traders', '1/30/2023', 269.01, 100, '11/7/2023', '19-07-2023', 'Final', 268.79, 0.22, 100, 'Final'),
  makeCafRow('caf-uz-7', '7', '01. Upazila Road', 'Terokhada', '247942006', 'Rehabilitation Ajogora R&H-Sheikhpura GC Road from Ch. 1059-2532m Under Terokhada', 'CAFDRIRP/Khul/UZR/W-06/2020-21', '596505', 1.473, 0, 0, 56.15, 'M/S Anis Traders, Bagerhat', '10/24/2021', 53.34, 100, '04-02-2022 Ext. 05-03-23', '2/13/2023', 'Final', 53.26, 0.08, 100, 'Final'),
  makeCafRow('caf-uz-8', '8', '01. Upazila Road', 'Dumuria', '247302006', 'Rehabilitation Komrail RHD road (Altafer More)-Dhamalia bazar-Boruna GC (Ch. 00-2290m)', 'CAFDRIRP/Khul/UZR/W-10/2020-21', '596509', 2.290, 0, 0, 150.17, 'Sirajul & Bishwjit (JV), Khulna', '1/5/2022', 123.85, 100, '11/22/2022', '11/22/2022', 'Final', 122.30, 1.55, 100, 'Final'),
  makeCafRow('caf-uz-9', '9', '01. Upazila Road', 'Dumuria', '247302008', 'Rehabilitation Mostafar More RHD-Rajbandh-Kaiya GC road (Ch. 00-3200m)', 'CAFDRIRP/Khul/UZR/AM/W-19/2022-23', '846549', 3.200, 0, 0, 819.00, 'M/S S. R. Traders', '8/6/2023', 647.82, 100, '12-05-2024 Ext. 30-01-2025', '', 'Final', 645.01, 2.81, 100, 'Final'),
  makeCafRow('caf-uz-10', '10', '01. Upazila Road', 'Dumuria', '247302002', 'Rehabilitation Daulatpur-Sahpur GC Road from Ch. 350-6960m Under Dumuria', 'CAFDRIRP/Khul/UZR/ER/W-48/2025-26', '1300053', 6.610, 0, 0, 524.14, 'M/S Noor Construction', '9/7/2026', 479.06, 5, '5/6/2027', '', '', 0, 479.06, 0, 'Layout Given'),
  makeCafRow('caf-uz-11', '11', '01. Upazila Road', 'Dacope', '247172005', 'Rehabilitation Kalinagar GC-Mongla port (Banisanta Bazar) Road from Ch. 00-5000m', 'CAFDRIRP/Khulna/UZR/W-14/2021-22', '646669', 5.000, 0, 0, 317.40, 'ATC-SRT (JV), Khulna', '3/31/2022', 304.72, 100, '10/6/2022', '10/27/2022', 'Final', 303.58, 1.14, 100, 'Final'),
  makeCafRow('caf-uz-12', '12', '01. Upazila Road', 'Dacope', '247172003', 'Rehabilitation Chalna (Poddergong)-Khutakhali GC Road from Ch. 3925-6380m', 'CAFDRIRP/Khulna/UZR/AM/W-57/2026-27', '1367095', 2.455, 0, 0, 179.99, '', '', 0, 0, '', '', '', 0, 0, 0, 'Tender Opening Date 23-11-2026'),
  makeCafRow('caf-uz-13', '13', '01. Upazila Road', 'Dacope', '247172005', 'Rehabilitation Kalinagar GC-Mongla port (Banisanta Bazar) Road from Ch. 7730m-10600m', 'CAFDRIRP/Khulna/UZR/AM/W-58/2026-27', '1367096', 2.870, 0, 0, 232.16, '', '', 0, 0, '', '', '', 0, 0, 0, 'Tender Opening Date 23-11-2026'),
  makeCafRow('caf-uz-14', '14', '01. Upazila Road', 'Paikgacha', '247642013', 'Rehabilitation of Alamtala(Char Mosjid) RHD-Garaikhali GC Road from Ch. 7000-15800m', 'CAFDRIRP/Khul/UZR/W-18/2022-23', '750841', 8.800, 0, 0, 456.05, 'M/S S. R. Traders', '1/30/2023', 488.20, 100, '07-11-2023 Ext. 28-02-2024', '15-01-2024', 'Final', 463.67, 24.53, 100, 'Final'),
  makeCafRow('caf-uz-15', '15', '01. Upazila Road', 'Paikgacha', '247642006', 'Rehabilitation of Kopilmuni GC-Samukputa bazar-Katamari-Baroaria GC Road (Ch. 3350-7370m)', 'CAFDRIRP/Khulna/UZR/ER/W-37/2024-25', '1065556', 4.020, 0, 0, 213.48, 'Md. Abdul Hakim', '4/10/2025', 192.13, 100, '10/16/2025', '', 'Final', 192.00, 0.13, 100, 'Final'),
  makeCafRow('caf-uz-16', '16', '01. Upazila Road', 'Dighalia', '247402004', 'Rehabilitation of Mazirgati GC-Bamondanga RHD Road from Ch. 00-4230m Under Dighalia', 'CAFDRIRP/Khulna/UZR/ER/W-51/2025-26', '1274655', 4.230, 0, 0, 257.00, 'M/S Arif & Asif Construction', '7/30/2026', 236.44, 5, '2/26/2027', '', '', 0, 236.44, 0, 'Layout Given & Palisading Post Casting on going'),
  makeCafRow('caf-uz-17', '17', '01. Upazila Road', 'Rupsa', '247752008', 'Rehabilitation of Shealy-Chandpur-Singati road (Ch. 00-4350m) Under Rupsa', 'CAFDRIRP/Khulna/AM/UZR/W-20/2022-23', '850891', 4.350, 0, 0, 346.97, 'Mozahar Enterprise (Pvt.) Ltd.', '9/19/2023', 312.27, 100, '5/31/2024', '3/31/2024', 'Final', 311.20, 1.08, 100, 'Final'),
  makeCafRow('caf-uz-18', '18', '01. Upazila Road', 'Rupsa', '247752001', 'Periodic Thana H/Q-Alaipur hat-Sheikhpura GC (Rupsha Portion) Road (Ch. 00-2500 & 4000-7500m)', 'CAFDRIRP/Khulna/UZR/W-12/2021-22', '646667', 6.000, 0, 0, 643.27, 'ATC-SRT (JV), Khulna', '3/16/2022', 684.88, 100, '2/9/2023', '1/5/2023', 'Final', 675.80, 9.08, 100, 'Final'),
  makeCafRow('caf-uz-19', '19', '01. Upazila Road', 'Rupsa', '247752002', 'Rehabilitation of Khulna Mongla Highway at Elaipur-Kutirhat Road (Ch. 1690-4070m)', 'CAFDRIRP/Khulna/UZR/W-13/2021-22', '646668', 2.380, 0, 0, 221.80, 'ATC-SRT (JV), Khulna', '4/17/2022', 217.68, 100, '11/28/2022', '1/9/2023', 'Final', 213.94, 3.74, 100, 'Final'),
  makeCafRow('caf-uz-20', '20', '01. Upazila Road', 'Rupsa', '247752004', 'Rehabilitation of Alaipur hat-Khulna Terokhada R&H at Palerhat Road (Ch. 00-4000m)', 'CAFDRIRP/Khulna/UZR/ER/W-45/2024-25', '1107668', 4.000, 0, 0, 366.40, 'Shaikat Enterprise', '8/26/2025', 329.76, 100, '22-04-2026 Ext. 10-10-2026', '', '4th R/A', 295.63, 34.13, 90, 'Carpeting Complete'),
  makeCafRow('caf-uz-21', '21', '01. Upazila Road', 'Rupsa', '247752009', 'Rehabilitation of Khulna Mongla H/way Kudir Battala-Lockpur GC Mongla road (Ch. 00-5000m)', 'CAFDRIRP/Khulna/UZR/ER/W-29/2022-23', '909940', 5.000, 0, 0, 509.58, 'Barendra Construction LTD.', '5/17/2024', 458.63, 95, '18-01-25 Ext. 15-12-25', '', '7th R/A', 383.74, 74.89, 84, 'Carpeting Complete'),

  // 02. Rehabilitation of Union Road (SL 1 - 15)
  makeCafRow('caf-un-1', '1', '02. Union Road', 'Koyra', '247533001', 'Rehabilitation Koyra UP-4 No Koyra Bazar Road from Ch. 00-2400m Under Koyra', 'CAFDRIRP/Khul/UNR/W-01/2020-21', '596527', 2.400, 0, 0, 132.72, 'M/S Raka Ent., Satkhira', '11/23/2021', 46.71, 100, '9/27/2022', '', 'Final', 46.71, 0, 100, 'Work Cancel & Joint Measurement Done (Orig Contract 129.22 lac)'),
  makeCafRow('caf-un-2', '2', '02. Union Road', 'Koyra', '247533001', 'Rehabilitation of Koyra UP-4 No Koyra Bazar Road from Ch. 00-2393m [Remaining Work]', 'CAFDRIRP/Khulna/UNR/W-01(A)/2025-26', '1247738', 2.393, 0, 0, 119.21, 'M/S Nazifa Enterprise', '5/5/2026', 113.24, 5, '1/11/2027', '', '', 0, 113.24, 0, 'Layout Given'),
  makeCafRow('caf-un-3', '3', '02. Union Road', 'Koyra', '247533003', 'Rehabilitation Koyra UP-Suti Bazar Road from Ch. 00-2325m Under Koyra', 'CAFDRIRP/Khul/UNR/W-05/2020-21', '570491', 2.325, 0, 0, 93.14, 'Jahingir Alam', '8/26/2021', 88.48, 100, '31-05-2022 Ext. 10-02-2026', '', 'Final', 88.40, 0.08, 100, 'Final'),
  makeCafRow('caf-un-4', '4', '02. Union Road', 'Koyra', '247533009', 'Periodic Moheshawripur UP-Baniakhali Bazar via Noyani Road from Ch. 2800-4120m', 'CAFDRIRP/Khulna/UNR/W-15/2021-22', '646670', 1.320, 0, 0, 39.84, 'Md. Nazrul Islam Nilu, Bagerhat', '3/20/2022', 37.85, 100, '26-09-22 Ext.10-02-23', '10/27/2022', 'Final', 37.82, 0, 100, 'Final'),
  makeCafRow('caf-un-5', '5', '02. Union Road', 'Koyra', '247533009', 'Rehabilitation Moheshawripur UP-Baniakhali Bazar via Noyani Road from Ch. 00-2800m', 'CAFDRIRP/Khul/UNR/ER/W-26/2023-24', '909946', 2.800, 0, 0, 151.53, 'Syed Ziaul Hoque', '2/6/2024', 143.96, 100, '12-08-2024 Ext. 15-09-2025', '11/26/2025', 'Final', 143.34, 0.62, 100, 'Carpeting Complete'),
  makeCafRow('caf-un-6', '6', '02. Union Road', 'Terokhada', '247943001', 'Rehabilitation of Ajogara UP office-Kola Bazar via Sreepur bazar Road (Ch. 00-4317m)', 'CAFDRIRP/Khul/UNR/AM/W-21/2023-24', '892254', 4.317, 0, 0, 250.73, 'Mozahar Enterprise (Pvt.) Ltd.', '1/20/2024', 225.66, 100, '03-10-2024 Ext. 30-05-2025', '', 'Final', 220.05, 0, 100, 'Final'),
  makeCafRow('caf-un-7', '7', '02. Union Road', 'Terokhada', '247943005', 'Rehabilitation of Joysena Bazar-Gazir hat Up Office Road (Ch. 00-1230m)', 'CAFDRIRP/Khulna/UNR/ER/W-34/2024-25', '1058193', 1.230, 0, 0, 18.19, 'M/S Fatema Enterprise', '2/23/2025', 17.28, 100, '6/23/2025', '', 'Final', 17.28, 0, 100, 'Final'),
  makeCafRow('caf-un-8', '8', '02. Union Road', 'Dacope', '247173002', 'Rehabilitation Banisanta UP Office-Banisanta Bazar Road from Ch. 00-4232m Under Dacope', 'CAFDRIRP/Khul/UNR/AM/W-28/2023-24', '909941', 4.232, 0, 0, 213.62, 'Barendra Construction LTD.', '5/12/2024', 192.26, 10, '1/18/2025', '', '', 0, 192.26, 0, 'Edging Resetting Complete & HBP On going'),
  makeCafRow('caf-un-9', '9', '02. Union Road', 'Dacope', '247173003', 'Rehabilitation Batbunia GC-Mozamnagar Bazar via Tildanga UP office Road (Ch. 00-2036m)', 'CAFDRIRP/Khulna/UNR/AM/W-35/2024-25', '1062507', 2.036, 0, 0, 74.39, 'M/S Jaba Enterprise', '3/10/2025', 77.67, 95, '16-09-2025 Ext 30-06-26', '', '4th R/A', 59.26, 18.41, 76, 'Carpeting Complete & Palisading Work on going'),
  makeCafRow('caf-un-10', '10', '02. Union Road', 'Rupsa', '247753008', 'Rehabilitation of Naihati UP Office-Lockpur GC Road from Ch. 00-4550m Under Rupsa', 'CAFDRIRP/Khulna/UNR/AM/W-41/2024-25', '1073195', 4.550, 0, 0, 301.34, 'M/S Sarder Enterprise', '4/27/2025', 294.98, 100, '12/20/2025', '', '4th R/A', 257.51, 37.47, 87, 'Carpeting Complete'),
  makeCafRow('caf-un-11', '11', '02. Union Road', 'Dumuria', '247303009', 'Rehabilitation of Dumuria (Chingra)-Sovna UP-Sovna westpara bazar (Ch. 1625m-3000m)', 'CAFDRIRP/Khulna/UNR/AM/W-52/2025-26', '1275774', 1.375, 0, 0, 71.57, 'Md. Badruddoza Bablu', '7/15/2026', 67.85, 10, '3/17/2027', '', '', 0, 67.85, 0, 'Layout Given & Palisading Work on going'),
  makeCafRow('caf-un-12', '12', '02. Union Road', 'Dumuria', '247303006', 'Rehabilitation of Salua bazar-Raghunathpur Bazar via Rangpur UP Office Road (Ch. 3512-6103m)', 'CAFDRIRP/Khulna/UNR/AM/W-54/2025-26', '1284498', 2.591, 0, 0, 121.87, 'M/S Hira Construction', '8/4/2026', 111.57, 0, '4/15/2027', '', '', 0, 111.57, 0, 'Layout on going'),
  makeCafRow('caf-un-13', '13', '02. Union Road', 'Batiaghata', '247123008', 'Rehabilitation of Amirpur UP Office-Phultala Hat Road from Ch. 966m-3150m Under Batiaghata', 'CAFDRIRP/Khulna/UNR/AM/W-54/2025-26', '', 2.184, 0, 0, 162.01, '', '', 0, 0, '', '', '', 0, 0, 0, 'Evaluation Sent to HQ'),
  makeCafRow('caf-un-14', '14', '02. Union Road', 'Dighalia', '247403003', 'Rehabilitation Barakpur Bazar (RHD)-Barakpur UP HQ-Lakohati Bazar-Kamargati (Ch. 5000-6805m)', 'CAFDRIRP/Khul/UNR/W-08/2020-21', '596507', 1.805, 0, 0, 78.82, 'M/S Toyfic Ent., Rupsa, Khulna', '10/21/2021', 74.88, 100, '27-04-2022 Ext. 07-07-22', '7/7/2022', 'Final', 74.60, 0.28, 100, 'Final'),
  makeCafRow('caf-un-15', '15', '02. Union Road', 'Dighalia', '247403008', 'Rehabilitation Jogipole UP Office to Rangpur UP Road from Ch. 1700-3020m Under Dighalia', 'CAFDRIRP/Khulna/UNR/ER/W-30/2023-24', '984769', 1.320, 0, 0, 59.51, 'M/S Bahauddin & Brothers', '5/24/2024', 56.54, 100, '12/3/2024', '', 'Final', 56.47, 0.07, 100, 'Final'),

  // 03. Rehabilitation of Village Road (SL 1 - 21)
  makeCafRow('caf-vr-1', '1', '03. Village Road', 'Phultala', '247694117', 'Rehabilitation Bejerdanga rail station-Bejerdanga primary school Volapata UZR (Ch. 00-1400m)', 'CAFDRIRP/Khul/VR/W-02/2020-21', '565424', 1.400, 0, 0, 52.93, 'M/s Faisal Ent.', '25-08-2021', 50.29, 100, '30-03-2022', '09-03-2022', 'Final', 50.26, 0.03, 100, 'Final'),
  makeCafRow('caf-vr-2', '2', '03. Village Road', 'Terokhada', '247944003', 'Rehabilitation of Bijoynagar-Bilduria Road from Ch. 00-618m Under Terokhada', 'CAFDRIRP/Khul/VR-A/W-17/2022-23', '817335', 0.618, 0, 0, 19.37, 'M/S Hujaifa Enterprise', '5/28/2023', 18.40, 100, '25-10-2023 Ext. 25-04-2024', '02-04-2024', 'Final', 15.64, 2.77, 85, 'Final'),
  makeCafRow('caf-vr-3', '3', '03. Village Road', 'Koyra', '247534002', 'Rehabilitation of R&H Kalna-Dashalia Khya Ghat Road from Ch. 00-1000m Under Koyra', 'CAFDRIRP/Khul/VR/AM/W-22/2023-24', '909945', 1.000, 0, 0, 46.11, 'Syed Ziaul Hoque', '2/6/2024', 43.81, 100, '6/30/2024', '', 'Final', 43.52, 0.29, 99, 'Final'),
  makeCafRow('caf-vr-4', '4', '03. Village Road', 'Koyra', '247534004', 'Rehabilitation of R&H Graduate-Loka WDB Road from Ch. 00-565m Under Koyra', 'CAFDRIRP/Khul/VR/AM/W-23/2023-24', '909948', 0.565, 0, 0, 27.79, 'M/S M.K Construction', '2/7/2024', 27.40, 100, '7/7/2024', '', 'Final', 26.20, 1.20, 96, 'Final'),
  makeCafRow('caf-vr-5', '5', '03. Village Road', 'Koyra', '247534001', 'Rehabilitation of Malikhali FRB to Sholohalia Road from Ch. 00-550m Under Koyra', 'CAFDRIRP/Khul/VR/AM/W-25/2023-24', '909942', 0.550, 0, 0, 50.10, 'M/S M.K Construction', '2/7/2024', 47.60, 100, '8/13/2024', '', 'Final', 47.31, 0.29, 99, 'Final'),
  makeCafRow('caf-vr-6', '6', '03. Village Road', 'Koyra', '247534041', 'Rehabilitation of Harinagar R&H-Naksha Road from Ch. 1010m-1900m Under Koyra', 'CAFDRIRP/Khul/VR/ER/W-27/2023-24', '909944', 0.890, 0, 0, 96.34, 'M/S M.K Construction', '2/7/2024', 91.53, 100, '8/13/2024', '', 'Final', 91.22, 0.31, 100, 'Final'),
  makeCafRow('caf-vr-7', '7', '03. Village Road', 'Koyra', '247534057', 'Rehabilitation of R&H Hatiardanga Culvert-Surikhali Bazar road via Patnikhali (Ch. 00-3000m)', 'CAFDRIRP/Khulna/VR/ER/W-49/2025-26', '1244169', 3.000, 0, 0, 167.89, 'Tuhin Traders', '5/4/2026', 159.50, 50, '12/3/2026', '', '', 0, 159.50, 0, 'Palisading work Complete & WBM Almost Completed'),
  makeCafRow('caf-vr-8', '8', '03. Village Road', 'Rupsa', '247754020', 'Rehabilitation of Zoar RHD-Mosabbarpur Bou Bazar Road from Ch. 00-1280m Under Rupsa', 'CAFDRIRP/Khul/VR/AM/W-32/2024-25', '1022224', 1.280, 0, 0, 69.68, 'M/S Jaba Enterprise', '12/15/2024', 66.20, 100, '4/2/2025', '', 'Final', 65.66, 0, 100, 'Final'),
  makeCafRow('caf-vr-9', '9', '03. Village Road', 'Rupsa', '247754024', 'Rehabilitation of Rupsha Bagerhat (Noman School)-Tilokhat Road from Ch. 1726m-4846m', 'CAFDRIRP/Khul/VR/ER/W-46/2024-25', '1107669', 3.120, 0, 0, 97.93, 'Araf Enterprise', '6/29/2025', 93.04, 100, '11/4/2025', '', 'Final', 90.76, 0, 100, 'Final'),
  makeCafRow('caf-vr-10', '10', '03. Village Road', 'Rupsa', '247754035', 'Rehabilitation of Naihati Kalibari Bazar-Debipur-Sutal Battala FRB Road (Ch. 00m-2700m)', 'CAFDRIRP/Khul/VR/AM/W-53/2025-26', '1284471', 2.700, 0, 0, 154.43, 'Talukder Enterprise', '8/3/2026', 136.00, 10, '4/15/2027', '', '', 0, 136.00, 0, 'Layout Given & Side Drain Work on going'),
  makeCafRow('caf-vr-11', '11', '03. Village Road', 'Dacope', '247174010', 'Rehabilitation Batbunia GC to Laxmikhala Bazar Via Kachari Bari Road (Ch. 2500m-3000m)', 'CAFDRIRP/Khulna/VR/AM/W-36/2024-25', '1062508', 0.500, 0, 0, 38.27, 'M/S Marium Trade Corporation', '3/11/2025', 36.35, 0, '9/17/2025', '', '', 0, 36.35, 0, 'PG Exp. 10/03/2026'),
  makeCafRow('caf-vr-12', '12', '03. Village Road', 'Dacope', '247174007', 'Rehabilitation Batbunia GC to Laxmikhala Bazar Via Kachari Bari Road (Ch. 00m-696m)', 'CAFDRIRP/Khulna/VR/AM/W-59/2026-27', '1367097', 0.696, 0, 0, 42.83, '', '', 0, 0, '', '', '', 0, 0, 0, 'Tender Opening Date 23-11-2026'),
  makeCafRow('caf-vr-13', '13', '03. Village Road', 'Paikgacha', '247644029', 'Rehabilitation R&H Laskar Gozalia Bridge-Chowmoni Bazar Road (Ch. 500m-4200m)', 'CAFDRIRP/Khulna/VR/AM/W-38/2024-25', '1065557', 3.700, 0, 0, 396.78, 'Jakaullah and Brothers Ltd.', '4/8/2025', 357.10, 70, '10/14/2025', '', '3rd R/A', 218.02, 139.08, 61, 'WBM & Palasiding Complete'),
  makeCafRow('caf-vr-14', '14', '03. Village Road', 'Paikgacha', '247644031', 'Rehabilitation Birashi mor R&H-Sankordana Bazar Road (Ch. 00-700 & 1760-3967m)', 'CAFDRIRP/Khulna/VR/AM/W-39/2024-25', '1065558', 2.907, 0, 0, 321.55, 'Jakaullah and Brothers Ltd.', '4/8/2025', 289.40, 25, '14-10-2025 Ext. 20-11-2026', '', '1st R/A', 57.94, 231.46, 20, 'ISG Complete'),
  makeCafRow('caf-vr-15', '15', '03. Village Road', 'Paikgacha', '247644071', 'Rehabilitation Shankardana Kheya ghat to Katamari Bazar via Taltala Kheya ghat (Ch. 00-2940m)', 'CAFDRIRP/Khulna/VR/ER/W-40/2024-25', '1065559', 2.940, 0, 0, 277.13, 'Jakaullah and Brothers Ltd.', '4/8/2025', 249.41, 35, '10/14/2025', '', '1st R/A', 25.00, 224.41, 10, 'Sub Base & WBM on going'),
  makeCafRow('caf-vr-16', '16', '03. Village Road', 'Paikgacha', '247644012', 'Rehabilitation Vedamari-Sonkordana Road from Ch. 00-3500m Under Paikgacha', 'CAFDRIRP/Khulna/VR/ER/W-42/2024-25', '1077546', 3.500, 0, 0, 331.15, 'Jakaullah and Brothers Ltd.', '4/27/2025', 314.59, 65, '03-01-2026 Ext. 03-09-2026', '', '5th R/A', 184.95, 129.64, 59, '2700m AS Complete & WBM Complete'),
  makeCafRow('caf-vr-17', '17', '03. Village Road', 'Paikgacha', '247644022', 'Rehabilitation Fatapur Primary school-Chowmoni Bazar via Moukhali Bazar (Ch. 00-1180m)', 'CAFDRIRP/Khulna/VR/ER/W-43/2024-25', '1077547', 1.180, 0, 0, 125.65, 'M/S Bhai Bhai Bali Bikroy Kendro', '4/8/2025', 119.37, 25, '10/14/2025', '', '', 0, 119.37, 0, 'Sand Filling Complete'),
  makeCafRow('caf-vr-18', '18', '03. Village Road', 'Paikgacha', '247644046', 'Rehabilitation Dakhin Kumkhali Shason Ghat-Dakhin Bainbaria Potlakhali Bridge (Ch. 4000-5462m)', 'CAFDRIRP/Khulna/VR/ER/W-44/2024-25', '1077548', 1.462, 0, 0, 149.93, 'M/S Lamia Enterprise', '4/8/2025', 142.44, 65, '14-10-2025 ext. 28-11-2026', '', '3rd R/A', 83.40, 59.04, 59, 'WBM Complete'),
  makeCafRow('caf-vr-19', '19', '03. Village Road', 'Dumuria', '247304129', 'Rehabilitation Line Beelpabla (Rayermahol Sluice gate)-Uttar Beelpabla Sikdarpara (Ch. 00-3423m)', 'CAFDRIRP/Khulna/VR/ER/W-47/2024-25', '1121944', 3.423, 0, 0, 294.26, 'Barendra Construction LTD.', '8/27/2025', 273.77, 20, '4/22/2026', '', '', 0, 273.77, 0, '2600-3423m Portion WBM on going'),
  makeCafRow('caf-vr-20', '20', '03. Village Road', 'Batiaghata', '247534046', 'Rehabilitation of Katianagla sluice gate-Baron para via Kayemkhola hula Road (Ch. 5682-6400m)', 'CAFDRIRP/Khulna/VR/ER/W-50/2025-26', '1251640', 0.718, 0, 0, 36.17, 'Oronno Traders', '5/13/2026', 34.36, 50, '11/19/2026', '', '', 0, 34.36, 0, 'WBM Complete'),
  makeCafRow('caf-vr-21', '21', '03. Village Road', 'Batiaghata', '247534041', 'Rehabilitation of Manob Shebaloy-Choyghoria Box Culvert Road from Ch. 00-1720m', 'CAFDRIRP/Khulna/VR/AM/W-31/2023-24', '988412', 1.720, 0, 0, 129.80, 'M/S Tania Enterprise', '7/14/2024', 114.41, 100, '31-03-2025 Ext. 07-03-2026', '', '4th R/A (P)', 93.67, 20.74, 82, 'Carpeting & Box Culvert work Complete'),

  // 04. Tree Plantation (SL 1)
  makeCafRow('caf-tp-1', '1', '04. Tree Plantation', 'Dumuria', '247302008', 'Tree Plantation of Mostafar More RHD-Rajbandh-Kaiya GC road (Ch. 700-3200m) Under Dumuria', 'CAFDRIRP/AM/tree-20/2025-26', '1305126', 0, 0, 1, 5.86, 'Imran Enterprise', '8/12/2026', 5.57, 50, '11/14/2026', '', '', 0, 5.57, 0, '975 nos Tree Plantation Complete'),

  // 05. Bridge Re-Construction (SL 1 - 2)
  makeCafRow('caf-br-1', '1', '05. Bridge', 'Batiaghata', '247123002', 'Re-Construction of 15.00 m Long RCC Girder Bridge on Gangarampur UP Office-Titukhali hat Road at Ch. 4158m', 'CAFDRIRP/Khulna/UNR/Brdg/ER/W-01/2023-24', '922360', 0, 15.0, 0, 158.22, 'Barendra Construction LTD.', '5/12/2024', 142.40, 62, '3/30/2025', '', '2nd R/A', 73.52, 68.88, 52, 'Slab Casting Complete'),
  makeCafRow('caf-br-2', '2', '05. Bridge', 'Batiaghata', '247125022', 'Re-Construction of 24.00 m Long RCC Girder Bridge on Kharabad-Koriarvita Bridge at Ch. 1205m', 'CAFDRIRP/Khulna/VR/Brdg/ER/W-02/2023-24', '976413', 0, 24.0, 0, 214.10, 'M/S Kayed Builders', '9/4/2024', 202.87, 0, '5/10/2025', '', '', 0, 202.87, 0, 'Layout on going'),
];

export const CAFDRIRP_PROJECT: Project = {
  id: 'proj-cafdrirp',
  code: '06',
  shortName: 'CAFDRIRP',
  fullName: 'Cyclone Amphan & Flood Damage Rural Infrastructure Rehabilitation Project (CAFDRIRP)',
  district: 'Khulna',
  reportingMonth: 'October / 2026',
  financialYear: 'FY 2026-2027',
  currencyUnit: 'Lakh',
  groupingLabel: 'Component',
  description: 'Component-wise progress report covering Upazila Roads, Union Roads, Village Roads, Tree Plantation & Bridge Re-Construction across Khulna District.',
  schemes: CAFDRIRP_SCHEMES,
  updatedAt: '2026-11-28T12:33:00Z',
};
