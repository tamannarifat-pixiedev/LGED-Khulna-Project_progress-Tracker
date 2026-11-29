import * as XLSX from 'xlsx';
import {
  CurrencyUnit,
  KNOWN_PROJECT_PRESETS,
  Project,
  SchemeRow,
  SchemeStatus,
} from '../types';
import { computeSummary, groupSchemesBy } from './calculations';

export interface ParsedProjectMeta {
  code?: string;
  shortName?: string;
  fullName?: string;
  district?: string;
  reportingMonth?: string;
  financialYear?: string;
  currencyUnit?: CurrencyUnit;
  groupingLabel?: 'Upazila' | 'Component' | 'Category';
}

export interface ParsedImportResult {
  schemes: SchemeRow[];
  detectedSheetName: string;
  detectedMeta?: ParsedProjectMeta;
}

function cleanNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val !== 'string') return 0;
  const cleaned = val.replace(/[,৳%\s]/g, '').replace(/[^\d.-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function cleanString(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/\uFFFD/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferStatus(
  phy: number,
  remarks: string,
  delayedText: string
): SchemeStatus {
  const combined = `${remarks} ${delayedText}`.toLowerCase();
  if (combined.includes('cancel') || combined.includes('বাতিল')) return 'Cancelled';
  if (combined.includes('expired') || combined.includes('delay')) return 'Time Expired';
  if (phy >= 100) return 'Completed';
  if (phy <= 0) return 'Not Started';
  return 'In Progress';
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Could not read file contents.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

function isColumnNumberRow(row: unknown[]): boolean {
  const nums: number[] = [];
  for (const cell of row) {
    const s = cleanString(cell);
    if (!s) continue;
    if (!/^\d{1,2}$/.test(s)) return false;
    nums.push(parseInt(s, 10));
  }
  if (nums.length < 5) return false;
  let sequentialMatches = 0;
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === nums[i - 1] + 1) sequentialMatches++;
  }
  return sequentialMatches >= 4 && nums[0] <= 2;
}

function isLikelySubHeaderRow(row: unknown[]): boolean {
  const tokens = row.map((c) => cleanString(c).toLowerCase()).filter(Boolean);
  if (tokens.length === 0) return false;
  const joined = tokens.join(' ');
  const subHeaderHints = [
    'length',
    'km',
    'nos',
    'amount',
    'tk.',
    'tk in lakh',
    'lakh',
    'type of bill',
    'paymentmade',
    'payment made',
    'remaining payment',
    'effective length',
  ];
  const hitCount = subHeaderHints.filter((h) => joined.includes(h)).length;
  const hasLongText = tokens.some((t) => t.length > 45);
  return hitCount >= 1 && !hasLongText;
}

function extractTenderAndRoadIds(
  pkgRaw: string,
  nameRaw: string,
  tenderColVal: string,
  roadIdColVal: string
): { packageNo: string; tenderId: string; roadId: string; schemeName: string } {
  let packageNo = pkgRaw;
  let tenderId = tenderColVal;
  let roadId = roadIdColVal;

  if (!tenderId && packageNo) {
    const tidMatch = packageNo.match(/\(?T\.?\s*ID\.?\s*:?\s*([A-Za-z0-9-]+)\)?/i);
    if (tidMatch) {
      tenderId = tidMatch[1].trim();
      packageNo = packageNo
        .replace(/\(?T\.?\s*ID\.?\s*:?\s*[A-Za-z0-9-]+\)?/i, '')
        .trim();
    }
  }

  if (!roadId && nameRaw) {
    const roadMatches = Array.from(
      nameRaw.matchAll(/(?:Road\s*Id|Road\s*ID|ID)\s*:?\s*(\d{5,})/gi)
    ).map((m) => m[1]);
    if (roadMatches.length > 0) {
      roadId = Array.from(new Set(roadMatches)).join(', ');
    }
  }

  return { packageNo, tenderId, roadId, schemeName: nameRaw };
}

function extractCodeFromFileName(fileName: string): string | undefined {
  const match = fileName.trim().match(/^(\d{1,3})[._\-\s]/);
  return match ? match[1].padStart(2, '0') : undefined;
}

function extractBannerMeta(
  bannerRows: unknown[][],
  combinedHeaders: string[],
  fileName = ''
): ParsedProjectMeta {
  const meta: ParsedProjectMeta = {};
  const bannerLines = bannerRows
    .map((r) => r.map((c) => cleanString(c)).filter(Boolean).join(' '))
    .filter(Boolean);
  const fullBannerText = `${bannerLines.join(' ')} ${combinedHeaders.join(' ')}`;

  for (const line of bannerLines) {
    const lower = line.toLowerCase();
    if (
      !meta.fullName &&
      (lower.includes('progress report') ||
        lower.includes('project') ||
        /\([A-Z0-9-]{2,12}\)/.test(line))
    ) {
      const cleanedTitle = line
        .replace(/^progress\s+report\s+(of|on|for)\s+/i, '')
        .trim();
      if (cleanedTitle.length >= 4) {
        meta.fullName = cleanedTitle;
      }
      const parenMatch = cleanedTitle.match(/\(([A-Za-z0-9-]{2,15})\)\s*$/);
      if (parenMatch) {
        meta.shortName = parenMatch[1].toUpperCase();
      }
    }

    const fyMatch = line.match(/\bFY\s*[:\-]?\s*(\d{4}\s*-\s*\d{2,4})/i);
    if (fyMatch && !meta.financialYear) {
      meta.financialYear = `FY ${fyMatch[1].replace(/\s+/g, '')}`;
    }

    const distMatch = line.match(/district\s*[:\-]\s*([A-Za-z\s]+?)(?:\s+reporting|\s+fy|$)/i);
    if (distMatch && !meta.district) {
      const d = distMatch[1].trim();
      meta.district = d.charAt(0).toUpperCase() + d.slice(1).toLowerCase();
    }

    const monthMatch = line.match(/reporting\s*month\s*[:\-]\s*([A-Za-z0-9/\s-]+)$/i);
    if (monthMatch && !meta.reportingMonth) {
      meta.reportingMonth = monthMatch[1].trim();
    }
  }

  if (/lakh|lac/i.test(fullBannerText)) {
    meta.currencyUnit = 'Lakh';
  } else if (/\bbdt\b|taka/i.test(fullBannerText)) {
    meta.currencyUnit = 'BDT';
  }

  if (combinedHeaders.some((h) => h.includes('component'))) {
    meta.groupingLabel = 'Component';
  } else if (combinedHeaders.some((h) => h.includes('category'))) {
    meta.groupingLabel = 'Category';
  } else if (combinedHeaders.some((h) => h.includes('upazila') || h.includes('উপজেলা'))) {
    meta.groupingLabel = 'Upazila';
  }

  const matchedPreset = KNOWN_PROJECT_PRESETS.find(
    (p) =>
      (meta.shortName && p.shortName.toLowerCase() === meta.shortName.toLowerCase()) ||
      fullBannerText.toLowerCase().includes(p.shortName.toLowerCase()) ||
      fileName.toLowerCase().includes(p.shortName.toLowerCase())
  );
  if (matchedPreset) {
    meta.code = matchedPreset.code;
    if (!meta.shortName) meta.shortName = matchedPreset.shortName;
    if (!meta.fullName) meta.fullName = matchedPreset.fullName;
  }

  if (!meta.code) {
    meta.code = extractCodeFromFileName(fileName);
  }

  return meta;
}

function parseSingleWorksheet(
  sheet: XLSX.WorkSheet,
  sheetName: string,
  defaultGroupName: string,
  fileName = ''
): ParsedImportResult {
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  if (rawRows.length === 0) {
    return { schemes: [], detectedSheetName: sheetName };
  }

  // Clone top rows and propagate horizontal merged header cells so multi-row LGED headers stay intact
  const headerScanLimit = Math.min(25, rawRows.length);
  const grid: string[][] = rawRows.map((row) =>
    Array.isArray(row) ? row.map((c) => cleanString(c)) : []
  );

  const merges = sheet['!merges'] || [];
  for (const merge of merges) {
    if (merge.s.r >= headerScanLimit) continue;
    const val = grid[merge.s.r]?.[merge.s.c] || '';
    if (!val) continue;
    for (let r = merge.s.r; r <= Math.min(merge.e.r, headerScanLimit - 1); r++) {
      if (!grid[r]) continue;
      for (let c = merge.s.c; c <= merge.e.c; c++) {
        if (!grid[r][c]) {
          grid[r][c] = val;
        }
      }
    }
  }

  // Find header row
  let headerIdx = -1;
  const headerKeywords = [
    'road',
    'scheme',
    'package',
    'contractor',
    'contract',
    'progress',
    'sl',
    'tender',
    'upazila',
    'estimated',
    'payment',
    'উপজেলা',
    'স্কীম',
    'প্যাকেজ',
    'ঠিকাদার',
    'চুক্তি',
  ];

  for (let i = 0; i < headerScanLimit; i++) {
    const row = grid[i];
    if (!row || row.length === 0) continue;
    const joined = row.join(' ').toLowerCase();
    const hits = headerKeywords.filter((k) => joined.includes(k)).length;
    if (hits >= 3 || (hits >= 2 && row.filter(Boolean).length >= 4)) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) headerIdx = 0;

  // Merge up to 3 stacked header rows (e.g., Estimated Amount -> Length -> km/m/Nos)
  let headerEndIdx = headerIdx;
  for (let r = headerIdx + 1; r <= Math.min(grid.length - 1, headerIdx + 3); r++) {
    if (isColumnNumberRow(grid[r])) {
      headerEndIdx = r;
      break;
    }
    if (isLikelySubHeaderRow(grid[r])) {
      headerEndIdx = r;
    } else {
      break;
    }
  }

  const maxCols = Math.max(
    ...grid.slice(headerIdx, headerEndIdx + 1).map((r) => r.length),
    0
  );

  const combinedHeaders: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    const parts: string[] = [];
    for (let r = headerIdx; r <= headerEndIdx; r++) {
      if (isColumnNumberRow(grid[r])) continue;
      const cell = (grid[r]?.[c] || '').toLowerCase();
      if (cell && !parts.includes(cell)) {
        parts.push(cell);
      }
    }
    combinedHeaders.push(parts.join(' ').trim());
  }

  const findCol = (predicate: (h: string, idx: number) => boolean): number =>
    combinedHeaders.findIndex((h, idx) => h.length > 0 && predicate(h, idx));

  const colSl = findCol((h) => /\bsl\b/.test(h) || h.includes('ক্রমিক'));
  const colGroup = findCol(
    (h) =>
      h.includes('upazila') ||
      h.includes('component') ||
      h.includes('category') ||
      h.includes('উপজেলা')
  );
  const colSubGroup = findCol(
    (h) => h.includes('work type') || h.includes('sub group') || h.includes('subgroup')
  );
  const colFy = findCol((h) => h.includes('financial year'));
  const colPkg = findCol((h) => h.includes('package') || h.includes('প্যাকেজ'));
  const colTender = findCol(
    (h, idx) => idx !== colPkg && (h.includes('tender') || h.includes('t.id') || h.includes('t. id'))
  );
  const colName = findCol(
    (h) => h.includes('scheme') || h.includes('road name') || h.includes('স্কীম')
  );
  const colRoadId = findCol(
    (h, idx) => idx !== colName && (h.includes('road id') || h.includes('কোড'))
  );
  const colContractor = findCol(
    (h) => h.includes('contractor') || h.includes('ঠিকাদার')
  );
  const colLengthKm = findCol(
    (h) =>
      h.includes('length (km)') ||
      h.includes('effective length') ||
      h.includes('কিঃমিঃ') ||
      (/\bkm\b/.test(h) && !h.includes('lakh'))
  );
  const colLengthM = findCol(
    (h, idx) =>
      idx !== colLengthKm &&
      (h.includes('length (m)') || h.includes('ব্রিজ') || /\bm\b/.test(h))
  );
  const colNos = findCol((h) => /\bnos\b/.test(h));
  const colEst = findCol(
    (h) =>
      (h.includes('estimated') || h.includes('প্রাক্কলিত')) &&
      (h.includes('amount') || h.includes('cost') || h.includes('lakh') || h.includes('tk')) &&
      !/\b(km|m|nos)\b/.test(h)
  );
  const colEstFallback =
    colEst >= 0
      ? colEst
      : findCol((h) => (h.includes('estimated') || h.includes('প্রাক্কলিত')) && !h.includes('length'));

  const colContract = findCol(
    (h) =>
      h.includes('contract amount') ||
      h.includes('চুক্তি মূল্য') ||
      (h.includes('contract') && !h.includes('date') && !h.includes('contractor'))
  );
  const colPaid = findCol(
    (h) =>
      h.includes('paymentmade') ||
      h.includes('paymentma de') ||
      h.includes('payment made') ||
      h.includes('amount paid') ||
      h.includes('পরিশোধিত')
  );
  const colRemaining = findCol(
    (h) => h.includes('remaining') || h.includes('অবশিষ্ট')
  );
  const colStart = findCol(
    (h) =>
      h.includes('date of contract') ||
      h.includes('start date') ||
      h.includes('চুক্তি সম্পাদনের')
  );
  const colActualCompletion = findCol(
    (h) => h.includes('actual date') || h.includes('actual completion')
  );
  const colCompletion = findCol(
    (h, idx) =>
      idx !== colActualCompletion &&
      (h.includes('work order') ||
        h.includes('completion date') ||
        h.includes('date of completion') ||
        h.includes('কার্য সম্পাদনের'))
  );
  const colRevised = findCol(
    (h) => h.includes('revised') || h.includes('বর্ধিত')
  );
  const colBill = findCol(
    (h) => h.includes('type of bill') || h.includes('bill') || h.includes('বিলের')
  );
  const colPhy = findCol(
    (h) => h.includes('physical') || /\bphy\b/.test(h) || h.includes('ভৌত')
  );
  const colFin = findCol(
    (h) =>
      h.includes('financial progress') ||
      (/\bfin\b/.test(h) && !h.includes('year')) ||
      h.includes('আর্থিক')
  );
  const colStatus = findCol(
    (h) => h.includes('delayed status') || (h.includes('status') && !h.includes('payment'))
  );
  const colRemarks = findCol(
    (h) => h.includes('remarks') || h.includes('activity') || h.includes('মন্তব্য')
  );

  const schemes: SchemeRow[] = [];
  let currentGroup = defaultGroupName;

  for (let i = headerEndIdx + 1; i < grid.length; i++) {
    const row = grid[i];
    if (!row) continue;
    if (isColumnNumberRow(row)) continue;

    const rowStr = row.join(' ').trim();
    if (!rowStr) continue;

    const lowerRow = rowStr.toLowerCase();
    if (lowerRow.startsWith('upazila:') || lowerRow.startsWith('উপজেলা')) {
      const extracted = rowStr.replace(/upazila:/i, '').replace(/^\d+\./, '').trim();
      if (extracted) currentGroup = extracted;
      continue;
    }

    if (
      lowerRow.includes('sub-total') ||
      lowerRow.includes('sub total') ||
      lowerRow.includes('grand total') ||
      lowerRow.includes('উপ-মোট') ||
      lowerRow.includes('সর্বমোট') ||
      lowerRow.includes('executive engineer') ||
      lowerRow.includes('excutive engineer') ||
      lowerRow.includes('sub-asstt') ||
      lowerRow.includes('accountant') ||
      lowerRow.includes('lged, khulna')
    ) {
      continue;
    }

    const rawName = colName >= 0 ? row[colName] || '' : row[2] || row[1] || '';
    const rawRoadId = colRoadId >= 0 ? row[colRoadId] || '' : '';
    const rawPkg = colPkg >= 0 ? row[colPkg] || '' : '';
    const rawTender = colTender >= 0 ? row[colTender] || '' : '';

    if (!rawName && !rawPkg && !rawRoadId) continue;
    if (
      rawName.toLowerCase().includes('scheme name') ||
      rawName.toLowerCase() === 'road name'
    ) {
      continue;
    }

    const { packageNo, tenderId, roadId, schemeName } = extractTenderAndRoadIds(
      rawPkg,
      rawName,
      rawTender,
      rawRoadId
    );

    const groupVal = colGroup >= 0 ? row[colGroup] || '' : '';
    if (groupVal) currentGroup = groupVal;

    const est = colEstFallback >= 0 ? cleanNumber(row[colEstFallback]) : 0;
    const contract = colContract >= 0 ? cleanNumber(row[colContract]) : 0;
    const paid = colPaid >= 0 ? cleanNumber(row[colPaid]) : 0;
    const rem =
      colRemaining >= 0
        ? cleanNumber(row[colRemaining])
        : Math.max(0, Math.round((contract - paid) * 100) / 100);
    const phyRaw = colPhy >= 0 ? cleanNumber(row[colPhy]) : 0;
    const phy = phyRaw > 0 && phyRaw <= 1 ? Math.round(phyRaw * 100) : Math.round(phyRaw);
    const finRaw =
      colFin >= 0
        ? cleanNumber(row[colFin])
        : contract > 0
          ? Math.round((paid / contract) * 100)
          : 0;
    const fin = finRaw > 0 && finRaw <= 1 ? Math.round(finRaw * 100) : Math.round(finRaw);
    const remarks = colRemarks >= 0 ? row[colRemarks] || '' : '';
    const statusText = colStatus >= 0 ? row[colStatus] || '' : '';

    schemes.push({
      id: `imp-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      slNo:
        colSl >= 0
          ? row[colSl] || String(schemes.length + 1)
          : String(schemes.length + 1),
      groupName: currentGroup,
      subGroup: colSubGroup >= 0 ? row[colSubGroup] || '' : '',
      financialYear: colFy >= 0 ? row[colFy] || '' : '',
      packageNo,
      tenderId,
      roadId,
      schemeName: schemeName || `Scheme ${schemes.length + 1}`,
      contractor: colContractor >= 0 ? row[colContractor] || '' : '',
      lengthKm: colLengthKm >= 0 ? cleanNumber(row[colLengthKm]) : 0,
      lengthM: colLengthM >= 0 ? cleanNumber(row[colLengthM]) : 0,
      nos: colNos >= 0 ? cleanNumber(row[colNos]) : 0,
      estimatedCost: est,
      contractAmount: contract,
      amountPaid: paid,
      remainingPayment: rem,
      workStartDate: colStart >= 0 ? row[colStart] || '' : '',
      workCompletionDate: colCompletion >= 0 ? row[colCompletion] || '' : '',
      revisedCompletionDate: colRevised >= 0 ? row[colRevised] || '' : '',
      actualCompletionDate:
        colActualCompletion >= 0 ? row[colActualCompletion] || '' : '',
      billType: colBill >= 0 ? row[colBill] || '' : '',
      physicalProgress: phy,
      financialProgress: fin,
      status: inferStatus(phy, remarks, statusText),
      remarks,
    });
  }

  const detectedMeta = extractBannerMeta(
    rawRows.slice(0, headerIdx),
    combinedHeaders,
    fileName
  );

  return {
    schemes,
    detectedSheetName: sheetName,
    detectedMeta,
  };
}

export function exportProjectToExcel(project: Project): void {
  const wb = XLSX.utils.book_new();
  const unitLabel = project.currencyUnit === 'Lakh' ? 'Tk. in Lakh' : 'Taka';

  const rows = project.schemes.map((s, idx) => ({
    'Sl. No.': s.slNo || String(idx + 1),
    [project.groupingLabel]: s.groupName,
    'Work Type': s.subGroup || '',
    'Financial Year': s.financialYear || '',
    'Package No.': s.packageNo,
    'e-Tender ID': s.tenderId || '',
    'Road ID': s.roadId,
    'Scheme / Road Name': s.schemeName,
    Contractor: s.contractor,
    'Start Ch.': s.startChainage || '',
    'End Ch.': s.endChainage || '',
    'Length (km)': s.lengthKm,
    'Length (m)': s.lengthM,
    Nos: s.nos,
    [`Estimated Cost (${unitLabel})`]: s.estimatedCost,
    [`Contract Amount (${unitLabel})`]: s.contractAmount,
    'Less/Above (%)': s.lessAbovePct || '',
    [`Amount Paid (${unitLabel})`]: s.amountPaid,
    [`Remaining (${unitLabel})`]: s.remainingPayment,
    'Work Start Date': s.workStartDate,
    'Completion Date (Contract)': s.workCompletionDate,
    'Revised Date': s.revisedCompletionDate || '',
    'Actual Completion Date': s.actualCompletionDate || '',
    'Bill Type': s.billType || '',
    'Physical Progress (%)': s.physicalProgress,
    'Financial Progress (%)': s.financialProgress,
    Status: s.status,
    'Remarks / Activity': s.remarks,
  }));

  const wsSchemes = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, wsSchemes, 'Progress Report');

  const groups = groupSchemesBy(project.schemes);
  const grand = computeSummary(project.schemes);
  const summaryRows = groups.map((g) => ({
    [project.groupingLabel]: g.groupName,
    'Total Schemes': g.summary.totalSchemes,
    Completed: g.summary.completedCount,
    'In Progress': g.summary.inProgressCount,
    'Time Expired': g.summary.delayedCount,
    Cancelled: g.summary.cancelledCount,
    'Total Length (km)': g.summary.totalLengthKm,
    [`Estimated Cost (${unitLabel})`]: g.summary.totalEstimatedCost,
    [`Contract Amount (${unitLabel})`]: g.summary.totalContractAmount,
    [`Amount Paid (${unitLabel})`]: g.summary.totalAmountPaid,
    [`Remaining (${unitLabel})`]: g.summary.totalRemainingPayment,
    'Physical Progress (%)': g.summary.avgPhysicalProgress,
    'Financial Progress (%)': g.summary.weightedFinancialProgress,
  }));

  summaryRows.push({
    [project.groupingLabel]: 'GRAND TOTAL',
    'Total Schemes': grand.totalSchemes,
    Completed: grand.completedCount,
    'In Progress': grand.inProgressCount,
    'Time Expired': grand.delayedCount,
    Cancelled: grand.cancelledCount,
    'Total Length (km)': grand.totalLengthKm,
    [`Estimated Cost (${unitLabel})`]: grand.totalEstimatedCost,
    [`Contract Amount (${unitLabel})`]: grand.totalContractAmount,
    [`Amount Paid (${unitLabel})`]: grand.totalAmountPaid,
    [`Remaining (${unitLabel})`]: grand.totalRemainingPayment,
    'Physical Progress (%)': grand.avgPhysicalProgress,
    'Financial Progress (%)': grand.weightedFinancialProgress,
  });

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  const safeFile = `${project.code}_${project.shortName}_Progress_Report.xlsx`.replace(
    /[^a-zA-Z0-9._-]/g,
    '_'
  );
  XLSX.writeFile(wb, safeFile);
}

export async function parseExcelFileToSchemes(
  file: File,
  defaultGroupName = 'General'
): Promise<ParsedImportResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  let bestResult: ParsedImportResult = {
    schemes: [],
    detectedSheetName: wb.SheetNames[0] || 'Sheet1',
  };

  for (const name of wb.SheetNames) {
    const sheet = wb.Sheets[name];
    if (!sheet) continue;
    const candidate = parseSingleWorksheet(sheet, name, defaultGroupName, file.name);
    if (candidate.schemes.length > bestResult.schemes.length) {
      bestResult = candidate;
    }
  }

  return bestResult;
}

export async function parsePdfFileToSchemes(
  file: File,
  defaultGroupName = 'General'
): Promise<ParsedImportResult> {
  const pdfBase64 = await fileToBase64(file);
  const res = await fetch('/api/parse-project-pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pdfBase64,
      fileName: file.name,
      defaultGroupName,
    }),
  });

  const raw = await res.text();
  if (!raw || !raw.trim() || raw.trim().startsWith('<')) {
    throw new Error(`Could not read PDF (HTTP ${res.status}).`);
  }

  const data = JSON.parse(raw) as {
    schemes?: SchemeRow[];
    detectedMeta?: ParsedProjectMeta;
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `PDF parsing failed (${res.status}).`);
  }

  const meta: ParsedProjectMeta = { ...(data.detectedMeta || {}) };
  if (!meta.code) {
    meta.code = extractCodeFromFileName(file.name);
  }

  return {
    schemes: Array.isArray(data.schemes) ? data.schemes : [],
    detectedSheetName: file.name,
    detectedMeta: meta,
  };
}

export async function parseSpreadsheetOrPdfFile(
  file: File,
  defaultGroupName = 'General'
): Promise<ParsedImportResult> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (isPdf) {
    return parsePdfFileToSchemes(file, defaultGroupName);
  }
  return parseExcelFileToSchemes(file, defaultGroupName);
}
