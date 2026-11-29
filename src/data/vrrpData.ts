import { FundEntry, Project, SchemeRow, SchemeStatus } from '../types';

function makeVrrpRow(
  id: string,
  slNo: string,
  groupName: string,
  financialYear: string,
  approvalDate: string,
  packageNo: string,
  tenderId: string,
  schSlNo: string,
  roadId: string,
  schemeName: string,
  contractor: string,
  startChainage: string,
  endChainage: string,
  effectiveM: number,
  estimatedCost: number,
  contractAmount: number,
  lessAbovePct: string,
  amountPaid: number,
  workStartDate: string,
  workCompletionDate: string,
  revisedCompletionDate: string,
  physicalProgress: number,
  delayedStatus: string,
  remarks: string
): SchemeRow {
  const finProg =
    contractAmount > 0 ? Math.round((amountPaid / contractAmount) * 100) : physicalProgress;
  const remainingPayment = Math.max(0, Math.round((contractAmount - amountPaid) * 100) / 100);
  let status: SchemeStatus = 'In Progress';
  if (delayedStatus.toLowerCase().includes('expired')) status = 'Time Expired';
  else if (remarks.toLowerCase().includes('cancel')) status = 'Cancelled';
  else if (physicalProgress >= 100) status = 'Completed';
  else if (physicalProgress === 0 && contractAmount === 0) status = 'Not Started';

  return {
    id,
    slNo,
    groupName,
    financialYear,
    approvalDate,
    packageNo,
    tenderId,
    schSlNo,
    roadId,
    schemeName,
    contractor,
    startChainage,
    endChainage,
    lengthKm: Math.round((effectiveM / 1000) * 1000) / 1000,
    lengthM: effectiveM,
    nos: 0,
    estimatedCost,
    contractAmount,
    lessAbovePct,
    amountPaid,
    remainingPayment,
    workStartDate,
    workCompletionDate,
    revisedCompletionDate,
    billType: remarks.includes('Final') ? 'Final' : '',
    physicalProgress,
    financialProgress: finProg,
    status,
    remarks,
  };
}

export const VRRP_SCHEMES: SchemeRow[] = [
  // 1. Batiaghata (9)
  makeVrrpRow('vrrp-1', '1', '1. Batiaghata', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/OL/18-19/W-02', '284260', '1', '247124021', 'Shyamganj - Joypur Road', 'Md. Alomgir Fakir', '-', '2,890', 2890, 7950235, 7552723.25, '-5%', 7549432, '2019/04/30', '2019/07/29', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-2', '2', '1. Batiaghata', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/OL/18-19/W-03', '284261', '1', '247124045', 'Rajbundh - Koiya Hat Road', 'MS. ZIAUL TRADERS', '-', '2,645', 2645, 7616531, 7463503, '-2%', 7461971, '2019/04/30', '2019/07/29', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-3', '3', '1. Batiaghata', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/Re-hab/18-19/W-04', '284262', '1', '247124041', 'Choyghoria R&H - Rupsha Bridge via Tetultala hat', 'M H Traders', '2,510', '3,691', 1181, 5274413, 5010692.35, '-5%', 5002794, '2019/04/24', '2019/07/08', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-4', '4', '1. Batiaghata', 'FY 2023-24', '21/Dec/23', 'LGED/KHU/VRRP/OL/23-24/W-40', '936207', '', '247124018', 'Baintala Hat - Narayanpur school Road', 'Fozila Enterprise', '-', '1,590', 1590, 3031273, 2879709.35, '-5%', 2846281, '2024/03/14', '2024/07/13', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-5', '5', '1. Batiaghata', 'FY 2023-24', '21/Dec/23', 'LGED/KHU/VRRP/OL/23-24/W-41', '936208', '', '247124098', 'Bariaria RHD- Sundarmahal Bandher Hat via Kodla Road', 'M/S Jafor Traders', '-', '855', 855, 4548778, 4321339.10, '-5%', 4286690, '2024/03/14', '2024/07/13', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-6', '6', '1. Batiaghata', 'FY 2024-25', '07/Nov/24', 'LGED/KHU/VRRP/OL/24-25/W-58', '1040453', '', '247124006', 'Amtala - Gangarampur Road', 'M/S Amanat Enterprise', '-', '1,000', 1000, 5415683, 5144898.85, '-5%', 3107000, '2025/01/23', '2025/05/22', '', 50, 'Time Expired', 'PG 12-10-25'),
  makeVrrpRow('vrrp-7', '7', '1. Batiaghata', 'FY 2024-25', '07/Nov/24', 'LGED/KHU/VRRP/OL/24-25/W-59', '1040454', '', '247124029', 'Andharia - Tengramari Road', 'M/S Asif Enterprise', '-', '1,490', 1490, 8158442, 7750519.90, '-5%', 7705294, '2025/01/23', '2025/06/22', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-8', '8', '1. Batiaghata', 'FY 2024-25', '07/Nov/24', 'LGED/KHU/VRRP/OL/24-25/W-60', '1040456', '', '247124034', 'Shimana - Badamtala Hat Road', 'M/S Razib Traders', '-', '1,000', 1000, 3252025, 3089423.75, '-5%', 3081277, '2025/01/22', '2025/05/21', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-9', '9', '1. Batiaghata', 'FY 2025-26', '', 'LGED/KHU/VRRP/UB/25-26/W-63', '1143497', '', '247124036', 'Bagmara Harintana-Rupsha Bipas Road', 'Fatema Enterprise', '-', '2,130', 2130, 15137222, 14380360.90, '-5%', 14334636, '2025/10/30', '2026/05/30', '', 100, '', ''),

  // 2. Dacope (2)
  makeVrrpRow('vrrp-10', '1', '2. Dacope', 'FY 2019-20', '09/Dec/19', 'LGED/Khu/VRRP/Re-hab/19-20/W-845', '409736', '1', '247174033', 'Chala KC Collage to Pankhali Ferry ghat World Visson Road', 'M/S JoY Enterprise', '2,512', '3,412', 900, 3816892, 3626047, '-5%', 3626046, '2020/03/19', '2020/05/18', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-11', '2', '2. Dacope', 'FY 2025-26', '', 'LGED/KHU/VRRP/OL/25-26/W-64', '1174794', '', '247174007', 'Lodobe Bazar to Buridabur via Kalikabati Pry. School', 'Miraj-Mira & Co.', '710', '1,710', 1000, 4583672, 4354488.40, '-5%', 1106000, '2026/01/26', '2026/05/25', '', 20, 'Time Expired', ''),

  // 3. Dighalia (9)
  makeVrrpRow('vrrp-12', '1', '3. Dighalia', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/OL/18-19/W-07', '284265', '1', '247404083', 'Aronghata Khulna-Satkhira Road Bakultala Mor - R & H Bi-pass Khuder Khal via Kapalipara Puja Mondir & H/O Dinesh Biswas', 'Md. Shamim Ahsan', '-', '754', 754, 2338099, 5153705.35, '120%', 5153511, '2019/04/30', '2019/07/14', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-13', '2', '3. Dighalia', 'FY 2018-19', '05/Feb/19', "Khu/VRRP/OL/18-19/'-do", '284265', '2', '247404042', 'RoadN Primary school-Daulatpur Ferryghat', 'Md. Shamim Ahsan (Pkg W-07)', '906', '2,006', 1100, 3086854, 0, '-100%', 0, '2019/04/30', '2019/07/14', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-14', '3', '3. Dighalia', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/OL/18-19/W-08', '284266', '1', '247404089', 'Teligati Pakar Matha-Khulna Mongla High way KDA Bi-pass Road', 'M/S Zarana Enterprise', '-', '1,180', 1180, 3238166, 3764909.85, '16%', 3764034, '2019/04/24', '2019/06/23', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-15', '4', '3. Dighalia', 'FY 2018-19', '05/Feb/19', "Khu/VRRP/OL/18-19/'-do", '284266', '2', '247404022', 'Jogipole Main Road :: Jogipole Pochimpara Vanga Mosque Shiromoni Dakhinpara Bipass Road', 'M/S Zarana Enterprise (Pkg W-08)', '-', '332', 332, 724897, 0, '-100%', 0, '2019/04/24', '2019/06/23', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-16', '5', '3. Dighalia', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/OL/18-19/W-09', '284267', '1', '247404005', 'Gazirhat Jangushia RHD ( Bottala More ) -Mohisdia RHD', 'Md. Alomgir Fakir', '-', '2,200', 2200, 6210376, 5899857.20, '-5%', 5898109, '2019/04/30', '2019/07/14', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-17', '6', '3. Dighalia', 'FY 2020-21', '05/Oct/20', 'LGED/Khu/VRRP/UB/20-21/W-24', '510511', '', '247404029', 'Aronghata Moralpara Road (Munshi Ruhul Amin Road) :: Bakul Talar More -Aronghata Gas Field Station.Santala Khal Via H/O Engg. Rezaul Karim', 'Mir Construction', '272', '1,185', 913, 5984604, 5685373.80, '-5%', 5644960, '2021/02/07', '2021/04/07', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-18', '7', '3. Dighalia', 'FY 2020-21', '05/Oct/20', 'LGED/Khu/VRRP/UB/20-21/W-25', '510512', '', '247404085', 'Aronghata Khulna-Satkhira Road Gonir Mill - Kapalipara Lata U.P Office connecting Road via H/O Dinesh Biswas, Puja Mondir, Ibrahim Sk', 'MH Traders', '-', '842', 842, 5624782, 5343542, '-5%', 5336111, '2021/02/07', '2021/04/07', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-19', '8', '3. Dighalia', 'FY 2024-25', '13/Nov/24', 'LGED/KHU/VRRP/UB/24-25/W-62', '1042515', '', '247404058', 'Hazigram Nazimer Battala to Bativita Bashur Mar Kheya Ghat (Dohar Khal Sluice Gate) via Omar Ali Master house & Mohammadia Jame Mosque Road', 'Lasker & Brothers', '-', '925', 925, 13377173, 12708314.35, '-5%', 12642196, '2025/01/23', '2025/06/30', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-20', '9', '3. Dighalia', 'FY 2025-26', '', 'LGED/KHU/VRRP/OL/25-26/W-64', '', '1', '247174007', 'Lodobe Bazar to Buridabur via Kalikabati Pry. School', 'Not Contracted', '710', '1,710', 1000, 4462747, 0, '', 0, '', '', '', 0, '', 'Not Contracted Amount'),

  // 4. Dumuria (8)
  makeVrrpRow('vrrp-21', '1', '4. Dumuria', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/Re-hab/18-19/W-01', '284259', '1', '247304133', 'Buruli Bridge-Nurania Mohila Madrasa RHD', 'KHAN SHAHIN', '200', '1,180', 980, 3226784, 7072256.95, '119%', 7071461, '2019/04/24', '2019/07/08', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-22', '2', '4. Dumuria', 'FY 2018-19', '05/Feb/19', "Khu/VRRP/OL/18-19/'-do", '284259', '2', '247304029', 'Chuknagar R&H-Arosnagar Bazar(End Baddabhumi)', 'KHAN SHAHIN (Pkg W-01)', '-', '1,240', 1240, 4217697, 0, '-100%', 0, '2019/04/24', '2019/07/08', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-23', '3', '4. Dumuria', 'FY 2022-23', '15/Jan/23', 'LGED/KHU/VRRP/OL/22-23/W-32', '864204', '', '247304018', 'Dumuria UZR-Banda Road', 'Taj Enterprise', '-', '1,530', 1530, 4650506, 4417980.70, '-5%', 4415774, '2023/04/23', '2023/08/23', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-24', '4', '4. Dumuria', 'FY 2023-24', '03/Aug/23', 'LGED/KHU/VRRP/UB/23-24/W-35', '864204', '', '247305229', 'Khalsi Abdul Shak house to Gazi para Eidgha via purbopara Eidgha Road', 'Shikder Construction', '-', '1,090', 1090, 8136305, 7729489.75, '-5%', 7728746, '2023/10/10', '2024/05/16', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-25', '5', '4. Dumuria', 'FY 2023-24', '14/Jan/24', 'LGED/KHU/VRRP/Re-hab/23-24/W-47', '939044', '', '247304132', 'Noakathi Bazar(UNR) -Ghoshgati -Noakathi west Para Road', 'M/S Talukder Enterprise', '-', '1,150', 1150, 3875251, 3681488.45, '-5%', 3672980, '2024/03/25', '2024/07/24', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-26', '6', '4. Dumuria', 'FY 2024-25', '15/Oct/24', 'LGED/KHU/VRRP/Re-hab/24-25/W-55', '1029939', '', '247304064', 'Salua-Santala-Nimtala Road', 'Maa & Mafi Construction', '-', '915', 915, 7541305, 7164239.75, '-5%', 3959376, '2024/12/29', '2025/05/18', '', 25, 'Time Expired', 'Cancel · PG 16-06-25'),
  makeVrrpRow('vrrp-27', '7', '4. Dumuria', 'FY 2024-25', '15/Oct/24', 'LGED/KHU/VRRP/OL/24-25/W-56', '1029940', '', '247305072', 'Noakati purbo para Road', 'Fatama Enterprise', '-', '1,420', 1420, 3281231, 3117169.45, '-5%', 3047300, '2024/12/29', '2025/04/18', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-28', '8', '4. Dumuria', 'FY 2024-25', '13/Nov/24', 'LGED/KHU/VRRP/Re-hab/24-25/W-61', '1022513', '', '247304016', 'Mandra-Namjad-Maynapur Road', 'SK> Rashel Kabir', '1,105', '2,015', 910, 8736118, 8299312.10, '-5%', 7872296, '2025/01/23', '2025/06/22', '', 100, '', 'Final'),

  // 5. Koyra (5)
  makeVrrpRow('vrrp-29', '1', '5. Koyra', 'FY 2021-22', '02/Mar/22', 'LGED/Khu/VRRP/OL/21-22/W-794', '', '', '247535103', 'Shakbari High School-6No. Koyra Primary School Road', 'Joyma Traders', '-', '2,520', 2520, 8625339, 8194072.05, '-5%', 8053709, '2022/05/19', '2022/08/22', '2022/12/28', 100, '', ''),
  makeVrrpRow('vrrp-30', '2', '5. Koyra', 'FY 2022-23', '22/Sep/22', 'LGED/KHU/VRRP/Re-hab/22-23/W-29', '', '', '247534096', '4 No. Koyra BC Road(Majarait)- Kashir khaldhar Road', 'M/S Maa Enterprise', '-', '1,530', 1530, 6987180, 6637821, '-5%', 6635861, '2023/07/03', '2024/01/30', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-31', '3', '5. Koyra', 'FY 2022-23', '15/Jan/23', 'LGED/KHU/VRRP/OL/22-23/W-33', '', '', '247534008', 'Koyra khal culvert-WDB Emb. Road', 'M/S M.K. Construction', '-', '840', 840, 4966946, 4718598.70, '-5%', 4714043, '2023/07/04', '2024/01/30', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-32', '4', '5. Koyra', 'FY 2022-23', '15/Jan/23', 'LGED/KHU/VRRP/Re-hab/22-23/W-34', '', '', '247534081', 'Patnikhali BC road -Uttar khawna BC Road', 'M/S Labib Traders', '-', '1,300', 1300, 7816334, 7815161.55, '0%', 7301656, '2023/04/23', '2023/09/22', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-33', '5', '5. Koyra', 'FY 2025-26', '', 'LGED/KHU/VRRP/Re-hab/25-26/W-68', '1178869', '', '247534072', 'Kacharibari Bazar- Bro Bari Bazar Road', 'Imon Enterprise', '-', '1,200', 1200, 6073583, 5769903.85, '-5%', 5755379, '2026/01/21', '2026/05/20', '', 50, 'Time Expired', ''),

  // 6. Paikgacha (14)
  makeVrrpRow('vrrp-34', '1', '6. Paikgacha', 'FY 2018-19', '17/Feb/19', 'Khu/VRRP/Re-hab/18-19/W-12', '293543', '1', '247644052', 'Fulbari Bazar - Darunmollik Kheyaghat Road', 'M/s Munna Enterprice', '-', '2,000', 2000, 8288905, 7874459.75, '-5%', 6429742, '2019/05/07', '2019/08/06', '', 100, '', ''),
  makeVrrpRow('vrrp-35', '2', '6. Paikgacha', 'FY 2020-21', '20/Jan/21', 'LGED/Khu/VRRP/Re-hab/20-21/W-1543', '553483', '', '247644017', 'Mahamudkati College More-Mahamudkati Bazar Road', 'Md. Karimul Islam', '-', '835', 835, 4648077, 4415643, '-5%', 4400086, '2021/10/01', '2021/11/30', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-36', '3', '6. Paikgacha', 'FY 2020-21', '20/Jan/21', 'LGED/Khu/VRRP/Re-hab/20-21/W-1544', '553484', '', '247644034', 'Horidhali UP Office -Munshi Gong Bazar Road', 'Sneha Costruction', '-', '755', 755, 3956276, 3758462, '-5%', 3742691, '2022/10/01', '2022/11/30', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-37', '4', '6. Paikgacha', 'FY 2020-21', '20/Jan/21', 'LGED/Khu/VRRP/Re-hab/20-21/W-1545', '553485', '', '247644031', 'Birashi mor R&H - SankoRoadana Bazar Road', 'M/s Khandokar Const.', '710', '1,775', 1065, 5769042, 5480590, '-5%', 5400289, '2023/10/01', '2023/11/30', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-38', '5', '6. Paikgacha', 'FY 2022-23', '15/Sep/22', 'LGED/KHU/VRRP/Re-hab/22-23/W-25', '', '', '247644013', 'Garikhali-Kumkhali Bibi Road', 'M/s Labib Traders', '-', '995', 995, 2844464, 2816161.58, '-1%', 2803399, '2023/02/22', '2023/04/10', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-39', '6', '6. Paikgacha', 'FY 2022-23', '15/Sep/22', 'LGED/KHU/VRRP/Re-hab/22-23/W-26', '', '', '247645125', 'Nuniapara WAPDA Sluice Gate - UZR-1 Near Salubunia RNGPS Road', 'M/s Ali Traders', '685', '1,700', 1015, 3051518, 2898942.10, '-5%', 2896860, '2022/12/22', '2023/02/19', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-40', '7', '6. Paikgacha', 'FY 2022-23', '20/Sep/22', 'LGED/KHU/VRRP/Re-hab/22-23/W-27', '', '', '247644041', 'Raruli Lokman Morol house -Katipara Bazar Road', 'Vhi Vhi Enterprice', '-', '1,010', 1010, 4282177, 4068068.15, '-5%', 4052847, '2022/12/22', '2023/02/19', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-41', '8', '6. Paikgacha', 'FY 2022-23', '20/Sep/22', 'LGED/KHU/VRRP/OL/22-23/W-28', '', '', '247644001', 'Ramnathpur-Taltala Road', 'M/s Labib Traders', '7,000', '8,000', 1000, 2007178, 2000012.37, '0%', 1947157, '2023/02/22', '2023/04/10', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-42', '9', '6. Paikgacha', 'FY 2022-23', '20/Oct/22', 'LGED/KHU/VRRP/OL/22-23/W-30', '', '', '247645066', 'Santa bazer to Zia khal Matha GC Road', 'M/s Shuvo Enterprice', '-', '1,100', 1100, 4220174, 4431182.70, '5%', 4431018, '2023/02/08', '2023/04/07', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-43', '10', '6. Paikgacha', 'FY 2023-24', '12/Sep/23', 'LGED/KHU/VRRP/OL/23-24/W-36', '880824', '', '247645037', 'Paikgacha Motor cycle stand (Village paikgacha) to Paikgacha Dakhinpara Madrasha house of Bakkar Gazi Road', 'Nafisa Enterprise', '-', '2,000', 2000, 4910943, 4665395.85, '-5%', 4602346, '2023/12/12', '2024/04/09', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-44', '11', '6. Paikgacha', 'FY 2023-24', '21/Dec/23', 'LGED/KHU/VRRP/OL/23-24/W-42', '936204', '', '247644010', 'Betbunia-Amurkata Road', 'M/S Borshan Enterprise', '-', '1,730', 1730, 10343716, 9826530.20, '-5%', 9657197, '2024/03/25', '2024/08/13', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-45', '12', '6. Paikgacha', 'FY 2023-24', '21/Dec/23', 'LGED/KHU/VRRP/OL/23-24/W-43', '736203', '', '247644089', 'Shipsha Bridge-Alamtala RHD Road (incl. 450m Not Contracted)', 'M/S Chuknagar Traders', '1,610', '2,060', 1820, 9784145, 9294937.75, '-5%', 9248586, '2024/03/11', '2024/07/30', '', 100, '', 'Final · 450m Not Contracted'),
  makeVrrpRow('vrrp-46', '13', '6. Paikgacha', 'FY 2023-24', '28/May/24', 'LGED/KHU/VRRP/OL/23-24/W-52', '996003', '', '247644047', 'Surikhali Tapotosh mondol house-Patrabunia Madrasha-Bogularchack high school Road', 'M/S Morium Enterprise', '-', '1,010', 1010, 8119402, 7713431.90, '-5%', 7423652, '2024/09/11', '2025/01/13', '', 100, '', ''),
  makeVrrpRow('vrrp-47', '14', '6. Paikgacha', 'FY 2025-26', '', 'LGED/KHU/VRRP/OL/25-26/W-65', '1174795', '', '247644085', 'Shibsha Ferry Ghat-Shatkhira-Ashasoni-Paikgacha Road', 'M/S Ishmum Construction', '-', '500', 500, 2973782, 2825092.90, '-5%', 2806629, '2026/01/26', '2026/05/25', '', 100, '', ''),

  // 7. Phultala (9)
  makeVrrpRow('vrrp-48', '1', '7. Phultala', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/OL/18-19/W-10', '284268', '1', '247694097', 'BejeRoadanga SaRoaderbari-Shikerhat Puraton Thana', 'M/s Towfiq Enterprise', '-', '1,686', 1686, 4277331, 6059296.65, '42%', 6039499, '2019/04/30', '2019/07/14', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-49', '2', '7. Phultala', 'FY 2018-19', '05/Feb/19', "Khu/VRRP/OL/18-19/'-do", '284268', '2', '247694033', 'Paygram kashba mosque Road', 'M/s Towfiq Enterprise (Pkg W-10)', '-', '675', 675, 2100876, 0, '-100%', 0, '2019/04/30', '2019/07/14', '', 100, '', ''),
  makeVrrpRow('vrrp-50', '3', '7. Phultala', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/OL/18-19/W-11', '284269', '1', '247695033', 'Chechuria GCCR-Paira GCCR Link Road', 'M/S Zarana Enterprise', '-', '783', 783, 2270377, 4651778.55, '105%', 4651717, '2019/04/24', '2019/06/23', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-51', '4', '7. Phultala', 'FY 2018-19', '05/Feb/19', "Khu/VRRP/OL/18-19/'-do", '284269', '2', '247694041', 'Bania pukur bazar-Potiabandha', 'M/S Zarana Enterprise (Pkg W-11)', '-', '1,000', 1000, 2626232, 0, '-100%', 0, '2019/04/30', '2019/06/29', '', 100, '', ''),
  makeVrrpRow('vrrp-52', '5', '7. Phultala', 'FY 2018-19', '24/Feb/19', 'Khu/VRRP/OL/18-19/W-13', '293544', '1', '247694018', 'Jugnipasha central Road-Abu Bakkar Gazi Road', 'M.M abdus Samad', '-', '1,590', 1590, 4328858, 7319245, '69%', 7316502, '2019/05/30', '2019/08/15', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-53', '6', '7. Phultala', 'FY 2018-19', '24/Feb/19', "Khu/VRRP/OL/18-19/'-do", '293544', '2', '247694114', 'Shikirhat UZR - Dhakin Dhihi Cotton mill via Dhkindhi NS govt primay school', 'M.M abdus Samad (Pkg W-13)', '-', '1,340', 1340, 3375611, 0, '-100%', 0, '2019/05/30', '2019/08/15', '', 100, '', ''),
  makeVrrpRow('vrrp-54', '7', '7. Phultala', 'FY 2021-22', '14/Oct/21', 'LGED/Khu/VRRP/Re-hab/21-22/W-1841', '626224', '', '247695046', 'Siraj SaRoader house at Jugnipasa Atimkhana - Vatpara Road to Uttar Dhi Eid Gha Road at Golam Rasul Road', 'M/S Sarder Enterprise', '-', '840', 840, 2425883, 2304588.85, '-5%', 2298299, '2022/02/07', '2022/04/07', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-55', '8', '7. Phultala', 'FY 2021-22', '14/Oct/21', 'LGED/Khu/VRRP/Re-hab/21-22/W-1842', '626225', '', '247694003', 'Alka Kundupara Road', 'Ripon Traders', '-', '970', 970, 2069378, 1965909.10, '-5%', 1930946, '2022/02/07', '2022/04/07', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-56', '9', '7. Phultala', 'FY 2023-24', '19/Sep/23', 'LGED/KHU/VRRP/Re-hab/23-24/W-37', '880828', '', '247694103', 'Jugnipasha R&H-Paygram Kashba Bazar Road', 'M/S Ela Construction', '-', '2,740', 2740, 13198592, 12538662.40, '-5%', 12537724, '2023/12/07', '2024/04/15', '', 100, '', 'Final'),

  // 8. Rupsa (16)
  makeVrrpRow('vrrp-57', '1', '8. Rupsa', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/OL/18-19/W-05', '284263', '1', '247755369', 'Naihati UP Khulna-Mongla H/Way-Elaipur Dokkain para Baitul-Aman Zami Mosque - Karnopur Railstation Road[Matiar Rahman Road]', 'M/S M R Khan Enterprise', '-', '1,050', 1050, 2725585, 6076195.25, '123%', 6036123, '2019/05/01', '2019/07/15', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-58', '2', '8. Rupsa', 'FY 2018-19', '05/Feb/19', "Khu/VRRP/OL/18-19/'-do", '284263', '2', '247754039', 'Zoar RHD Road-Zoar Pry. School,Eidgah-Zoar Hat', 'M/S M R Khan Enterprise (Pkg W-05)', '-', '1,225', 1225, 3670410, 0, '-100%', 0, '2019/05/01', '2019/07/15', '', 100, '', ''),
  makeVrrpRow('vrrp-59', '3', '8. Rupsa', 'FY 2018-19', '05/Feb/19', 'Khu/VRRP/OL/18-19/W-06', '284264', '1', '247755341', 'Naihati Kalibari Bazar-Sayed Sangbadik house via Jalil Moral house', 'M/s Shuvo Enterprise', '-', '1,000', 1000, 2419260, 5234978.80, '116%', 5123223, '2019/04/30', '2019/07/14', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-60', '4', '8. Rupsa', 'FY 2018-19', '05/Feb/19', "Khu/VRRP/OL/18-19/'-do", '284264', '2', '247755016', 'Shop of Akbar-Shahid Minar-Kali bari Bazar', 'M/s Shuvo Enterprise (Pkg W-06)', '-', '412', 412, 1247350, 0, '-100%', 0, '2019/04/30', '2019/07/14', '', 100, '', ''),
  makeVrrpRow('vrrp-61', '5', '8. Rupsa', 'FY 2018-19', '05/Feb/19', "Khu/VRRP/OL/18-19/'-do", '284264', '3', '247755357', 'Debipur Mohila College - Hogaldanga Zazi Moszid Road', 'M/s Shuvo Enterprise (Pkg W-06)', '-', '730', 730, 1843894, 0, '-100%', 0, '2019/04/30', '2019/07/14', '', 100, '', ''),
  makeVrrpRow('vrrp-62', '6', '8. Rupsa', 'FY 2019-20', '29/Dec/19', 'LGED/Khu/VRRP/Re-hab/19-20/W-916', '416202', '1', '247755095', 'Talimpur Faried shop-Rahimnagor Akborer More Road', 'M/S Mamoni Traders', '-', '1,100', 1100, 4271207, 4057646.65, '-5%', 4038873, '2020/04/19', '2020/06/18', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-63', '7', '8. Rupsa', 'FY 2021-22', '24/Nov/21', 'LGED/Khu/VRRP/OL/21-22/W-787', '640527', '', '247754028', 'Kazdia bazar-Sheikpurhat FRB near Alaipur bridge Road', 'Nawshin Constraction', '-', '1,240', 1240, 8015039, 7614287.05, '-5%', 7164197, '2022/03/01', '2022/05/30', '2022/12/30', 100, '', 'Final'),
  makeVrrpRow('vrrp-64', '8', '8. Rupsa', 'FY 2023-24', '21/Dec/23', 'LGED/KHU/VRRP/OL/23-24/W-44', '936202', '', '247755019', 'Sealihat-Normin upto WAPDA Road', 'M/S S.M Mizanur Rahman', '1,820', '3,650', 1830, 10088059, 9583656.05, '-5%', 9422351, '2024/03/14', '2024/09/13', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-65', '9', '8. Rupsa', 'FY 2023-24', '21/Dec/23', 'LGED/KHU/VRRP/OL/23-24/W-45', '936201', '', '247754046', 'Mobrak shak house -sholpur Ghat via Aminer Madrasa,Battala kabiar More village Deara Road', 'M/S Borshan Enterprise', '-', '1,280', 1280, 6831140, 6489583, '-5%', 6101695, '2024/03/14', '2024/12/30', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-66', '10', '8. Rupsa', 'FY 2023-24', '21/Dec/23', 'LGED/KHU/VRRP/OL/23-24/W-46', '936200', '', '247755127', 'Alaipur Shekpara Mosque-Nashir shaikh house Road', 'M/S A.S.S. Enterprise', '-', '1,000', 1000, 4916887, 4671042.65, '-5%', 4670929, '2024/03/14', '2024/07/13', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-67', '11', '8. Rupsa', 'FY 2023-24', '14/Jan/24', 'LGED/KHU/VRRP/OL/23-24/W-48', '939045', '', '247755434', 'Dopakhola BC road-Goara BC Road', 'SneJuti Enterprise', '920', '3,800', 2880, 10266364, 9753045.80, '-5%', 9587532, '2024/03/21', '2024/09/20', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-68', '12', '8. Rupsa', 'FY 2023-24', '31/Jan/24', 'LGED/KHU/VRRP/OL/23-24/W-49', '952852', '', '247754025', 'Jabusa Bhangonpar-Jabusa H\\School-Kheayaghat Road', 'M/S Shathi & Brothers', '1,175', '2,440', 1265, 6534457, 6207734.15, '-5%', 6136809, '2024/04/16', '2024/10/10', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-69', '13', '8. Rupsa', 'FY 2024-25', '02/Sep/24', 'LGED/KHU/VRRP/OL/24-25/W-53', '996004', '', '247755031', 'H/O Khidir Box-Janata Market Road', 'M/S G.M Mintu', '20', '500', 480, 1896431.80, 1896431.80, '0%', 1871000, '2024/12/19', '2025/04/18', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-70', '14', '8. Rupsa', 'FY 2024-25', '02/Sep/24', 'LGED/KHU/VRRP/OL/24-25/W-54', '1025140', '', '247755387', 'Alaipur Sheakhpura FRB Narikeli Rabindra nath house - Kachatala Bazar Road', 'M/S Farhan Traders', '-', '1,420', 1420, 5684556, 5400328, '-5%', 5309949, '2024/12/01', '2025/04/18', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-71', '15', '8. Rupsa', 'FY 2024-25', '06/Nov/24', 'LGED/KHU/VRRP/OL/24-25/W-57', '1040452', '', '247755106', 'Sherefaltala Nandanpur Pother Bazar -Mozid House Bastala Bazar via Vaddragati Bishkut Factory .up Mohisagunni puja khola H/o Amir Kobiraz - Pulerhat Bazar Road Via H/o Rokeya Begom Road', 'Sajal Dairy Farm', '-', '1,125', 1125, 7246493, 6884168.35, '-5%', 6873257, '2025/01/23', '2025/06/22', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-72', '16', '8. Rupsa', 'FY 2025-26', '', 'LGED/KHU/VRRP/Re-hab/25-26/W-66', '1174796', '', '247755186', 'Dabipur Sutal Battala-Noman School via Masum Mollah house road', 'M/S Biswas Traders', '-', '1,400', 1400, 5559477, 5281503.15, '-5%', 4922600, '2026/01/19', '2026/05/18', '', 50, 'Time Expired', ''),

  // 9. Terokhada (6)
  makeVrrpRow('vrrp-73', '1', '9. Terokhada', 'FY 2022-23', '27/Nov/22', 'LGED/KHU/VRRP/OL/22-23/W-31', '', '', '247944004', 'Atlia-Adampur GCC Road', 'M/s Labib Traders', '-', '1,402', 1402, 5427799, 5425030.82, '0%', 5423657, '2023/03/20', '2023/07/26', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-74', '2', '9. Terokhada', 'FY 2023-24', '21/Dec/23', 'LGED/KHU/VRRP/Re-hab/23-24/W-38', '936206', '', '247944022', 'Harikhali (Mandertali) R&H Gazipur Road', 'M/S Roza Enterprise', '-', '1,600', 1600, 9788074, 9298670.30, '-5%', 8906655, '2024/03/14', '2024/08/13', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-75', '3', '9. Terokhada', 'FY 2023-24', '21/Dec/23', 'LGED/KHU/VRRP/Re-hab/23-24/W-39', '936205', '', '247945019', 'Agoroamtala Road', 'A.R. Enterprise', '-', '830', 830, 5059311, 4806345.45, '-5%', 4788079, '2024/03/13', '2024/07/22', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-76', '4', '9. Terokhada', 'FY 2023-24', '19/Mar/24', 'LGED/KHU/VRRP/Re-hab/23-24/W-50', '969200', '', '247945119', "Padmabila Bazar Towards Beel Road Via Saheb Ali Member's house Road", 'M/S Vai vai Enterprise', '-', '1,100', 1100, 5793172, 5503513.40, '-5%', 5491994, '2024/05/21', '2024/09/02', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-77', '5', '9. Terokhada', 'FY 2023-24', '11/Nov/24', 'LGED/KHU/VRRP/Re-hab/23-24/W-51', '969201', '', '247944017', 'Patla Karoria-Induhati FRB Road', 'M/S Ela Construction', '4,075', '5,110', 1035, 9264278.60, 9229326, '0%', 9229326, '2024/05/19', '2024/10/01', '', 100, '', 'Final'),
  makeVrrpRow('vrrp-78', '6', '9. Terokhada', 'FY 2025-26', '', 'LGED/KHU/VRRP/OL/25-26/W-67', '1178868', '', '247944022', 'Harikhali (Mandertali) R&H Gazipur Road', 'M/S Farhan Traders', '1,600', '2,790', 1190, 7979826, 7580834.70, '-5%', 2842088, '2026/01/26', '2026/06/15', '', 22, 'Time Expired', ''),
];

export const VRRP_FUND_ENTRIES: FundEntry[] = [
  { id: 'f-1', date: '29/May/19', amount: 7500000 },
  { id: 'f-2', date: '22/Aug/19', amount: 10000000 },
  { id: 'f-3', date: '10/Oct/19', amount: 10000000 },
  { id: 'f-4', date: '24/Dec/19', amount: 10000000 },
  { id: 'f-5', date: '05/Feb/20', amount: 10000000 },
  { id: 'f-6', date: '23/Feb/20', amount: 10000000 },
  { id: 'f-7', date: '31/Mar/20', amount: 20000000 },
  { id: 'f-8', date: '08/Jun/20', amount: -10000000, note: 'Adjustment' },
  { id: 'f-9', date: '08-11-2020 & 18-03-2021', amount: 17500000 },
  { id: 'f-10', date: '12/1/2022, 29/3/22, 12/4/22', amount: 35000000 },
  { id: 'f-11', date: '13/10/22, 28/12/22', amount: 21575000 },
  { id: 'f-12', date: '10-07-23 & 24-03-24', amount: 40000000 },
  { id: 'f-13', date: '2-6-24 & 11-6-24', amount: 27000000 },
  { id: 'f-14', date: '7/31/2024', amount: 30000000 },
  { id: 'f-15', date: '2/16/2025', amount: 30000000 },
  { id: 'f-16', date: '6/1/2025', amount: 39331778 },
  { id: 'f-17', date: '8/27/2025', amount: 20000000 },
  { id: 'f-18', date: '12/14/2025', amount: 10000000 },
  { id: 'f-19', date: '1/7/2026', amount: 10000000 },
  { id: 'f-20', date: '3/10/2026', amount: 20000000 },
  { id: 'f-21', date: '4/13/2026', amount: 23000000 },
];

export const VRRP_PROJECT: Project = {
  id: 'proj-vrrp',
  code: '03',
  shortName: 'VRRP',
  fullName: 'Village Road Rehabilitation Project (VRRP)',
  district: 'Khulna',
  reportingMonth: 'August / Nov 2026 (28/Nov/26)',
  financialYear: 'FY 2018-19 to 2025-26',
  currencyUnit: 'BDT',
  groupingLabel: 'Upazila',
  description: 'Contract Status of Village Road Rehabilitation Project (VRRP) across 9 Upazilas of Khulna District.',
  schemes: VRRP_SCHEMES,
  fundEntries: VRRP_FUND_ENTRIES,
  cashInHand: 3574332,
  updatedAt: '2026-11-28T12:33:00Z',
};
