import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PdfSectionStats {
  totalSchemes: number;
  completedCount: number;
  inProgressCount: number;
  delayedCount: number;
  cancelledCount: number;
  notStartedCount: number;
  totalEstimatedCost: number;
  totalContractAmount: number;
  totalAmountPaid: number;
  totalRemainingPayment: number;
  totalLengthKm: number;
  totalLengthM: number;
  totalNos: number;
  avgPhysicalProgress: number;
  weightedFinancialProgress: number;
  groupBreakdown: Array<{
    groupName: string;
    schemeCount: number;
    completedCount: number;
    lengthKm: number;
    lengthM: number;
    nos: number;
    contractAmount: number;
    amountPaid: number;
    remainingPayment: number;
    avgPhysicalProgress: number;
    financialProgress: number;
  }>;
}

export interface PdfSchemeItem {
  id: string;
  slNo: string;
  groupName: string;
  subGroup?: string;
  packageNo: string;
  roadId: string;
  schemeName: string;
  contractor: string;
  lengthKm: number;
  lengthM: number;
  nos: number;
  contractAmount: number;
  amountPaid: number;
  remainingPayment: number;
  physicalProgress: number;
  financialProgress: number;
  status: string;
  remarks: string;
}

export interface PdfProjectSection {
  projectId: string;
  code: string;
  shortName: string;
  fullName: string;
  district: string;
  reportingMonth: string;
  financialYear: string;
  currencyUnit: 'BDT' | 'Lakh';
  groupingLabel: 'Upazila' | 'Component' | 'Category';
  stats: PdfSectionStats;
  schemes: PdfSchemeItem[];
}

export interface TuktukPdfReport {
  title: string;
  subtitle: string;
  generatedAt: string;
  includeDetailedTable: boolean;
  executiveSummary: string;
  keyFindings: string[];
  risksAndActions: string[];
  sections: PdfProjectSection[];
}

function pdfSafeText(raw: string | undefined | null): string {
  if (!raw) return '';
  let text = String(raw);

  // Map common Bengali remarks found in LGED Khulna sheets to clean English so jsPDF Helvetica renders crisp text
  const replacements: Array<[RegExp, string]> = [
    [/ফাইনাল বিল প্রদান করা হয়েছে/g, 'Final Bill Paid'],
    [/চূড়ান্ত বিল প্রদান করা হয়েছে।?/g, 'Final Bill Paid'],
    [/চুরান্ত বিল প্রদান করা হয়েছে।?/g, 'Final Bill Paid'],
    [/বাতিল হয়েছে।?/g, 'Cancelled'],
    [/কাজ চলমান/g, 'Work in progress'],
    [/উক্ত সড়কটির চেইনেজ PWD সমাপ্ত করেছে।?/g, 'Chainage completed by PWD'],
  ];
  for (const [pattern, replacement] of replacements) {
    text = text.replace(pattern, replacement);
  }

  // Strip any remaining non-Latin1 characters that built-in Helvetica cannot render cleanly
  // eslint-disable-next-line no-control-regex
  text = text.replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '').replace(/\s{2,}/g, ' ').trim();
  return text;
}

function formatMoney(val: number, unit: 'BDT' | 'Lakh'): string {
  const num = Number(val) || 0;
  if (unit === 'Lakh') {
    return `${num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} Lac`;
  }
  return `Tk. ${num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function formatPlainNum(val: number, decimals = 2): string {
  const num = Number(val) || 0;
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

function getLastAutoTableY(doc: jsPDF): number {
  const anyDoc = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return anyDoc.lastAutoTable?.finalY ?? 40;
}

export function downloadTuktukPdfReport(report: TuktukPdfReport): void {
  const useLandscape =
    report.includeDetailedTable &&
    report.sections.some((s) => s.schemes && s.schemes.length > 0);

  const doc = new jsPDF({
    orientation: useLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  // Top Header Banner
  doc.setFillColor(15, 118, 110); // Teal-700
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(204, 251, 241); // Teal-100
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(
    'LOCAL GOVERNMENT ENGINEERING DEPARTMENT (LGED) — KHULNA',
    margin,
    8.5
  );

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  const safeTitle = pdfSafeText(report.title) || 'LGED Khulna Progress Report';
  doc.text(safeTitle.slice(0, 88), margin, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  const dateLabel = `Generated: ${new Date(report.generatedAt).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })} | Prepared by Tuk-Tuk AI`;
  const subText = pdfSafeText(report.subtitle);
  doc.text(subText ? `${subText.slice(0, 82)}  ·  ${dateLabel}` : dateLabel, margin, 22);

  let cursorY = 32;

  // Executive Summary Card
  if (report.executiveSummary) {
    const summaryLines = doc.splitTextToSize(
      pdfSafeText(report.executiveSummary),
      contentWidth - 8
    );
    const boxHeight = 10 + summaryLines.length * 4.2;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, cursorY, contentWidth, boxHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 118, 110);
    doc.text('EXECUTIVE SUMMARY', margin + 4, cursorY + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(summaryLines, margin + 4, cursorY + 10.5);

    cursorY += boxHeight + 5;
  }

  // Key Findings & Risks side-by-side (or stacked if narrow)
  if (report.keyFindings.length > 0 || report.risksAndActions.length > 0) {
    const findingsText = report.keyFindings.map((f) => `• ${pdfSafeText(f)}`).join('\n');
    const risksText = report.risksAndActions.map((r) => `• ${pdfSafeText(r)}`).join('\n');

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      theme: 'grid',
      styles: {
        fontSize: 8,
        cellPadding: 3,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
      },
      head: [['Key Progress Findings', 'Attention Items & Next Actions']],
      body: [[findingsText || 'No additional notes.', risksText || 'All monitored schemes on track.']],
      columnStyles: {
        0: { cellWidth: contentWidth * 0.55 },
        1: { cellWidth: contentWidth * 0.45 },
      },
    });
    cursorY = getLastAutoTableY(doc) + 6;
  }

  // Render Each Project Section
  report.sections.forEach((sec, idx) => {
    if (cursorY > pageHeight - 42) {
      doc.addPage();
      cursorY = 16;
    }

    // Section Banner
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, cursorY, contentWidth, 12, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(
      pdfSafeText(`${sec.code}. ${sec.shortName} — ${sec.fullName}`).slice(0, 105),
      margin + 3.5,
      cursorY + 5.2
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `District: ${sec.district}  |  Month: ${sec.reportingMonth}  |  Unit: ${sec.currencyUnit === 'Lakh' ? 'Tk. in Lakh' : 'BDT (Tk.)'}  |  Grouping: ${sec.groupingLabel}`,
      margin + 3.5,
      cursorY + 9.8
    );

    cursorY += 15;

    // 4 KPI Cards Row
    const cardGap = 3;
    const cardW = (contentWidth - cardGap * 3) / 4;
    const kpis = [
      {
        label: 'TOTAL SCHEMES',
        val: `${sec.stats.totalSchemes} (${sec.stats.completedCount} Done)`,
        sub: `${sec.stats.inProgressCount} In Prog · ${sec.stats.delayedCount} Exp · ${sec.stats.cancelledCount} Canc`,
      },
      {
        label: 'CONTRACT VALUE',
        val: formatMoney(sec.stats.totalContractAmount, sec.currencyUnit),
        sub: `Est: ${formatMoney(sec.stats.totalEstimatedCost, sec.currencyUnit)}`,
      },
      {
        label: 'PAYMENT STATUS',
        val: formatMoney(sec.stats.totalAmountPaid, sec.currencyUnit),
        sub: `Remaining: ${formatMoney(sec.stats.totalRemainingPayment, sec.currencyUnit)}`,
      },
      {
        label: 'OVERALL PROGRESS',
        val: `Phys ${sec.stats.avgPhysicalProgress}%`,
        sub: `Financial: ${sec.stats.weightedFinancialProgress}%`,
      },
    ];

    kpis.forEach((k, kIdx) => {
      const x = margin + kIdx * (cardW + cardGap);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, cursorY, cardW, 15, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(k.label, x + 2.5, cursorY + 4);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(k.val.slice(0, 26), x + 2.5, cursorY + 9.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text(k.sub.slice(0, 32), x + 2.5, cursorY + 13);
    });

    cursorY += 18;

    // Group Breakdown Table
    if (sec.stats.groupBreakdown.length > 0) {
      autoTable(doc, {
        startY: cursorY,
        margin: { left: margin, right: margin },
        theme: 'striped',
        styles: {
          fontSize: 7.5,
          cellPadding: 2,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.15,
        },
        headStyles: {
          fillColor: [15, 118, 110],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        head: [
          [
            sec.groupingLabel,
            'Schemes',
            'Done',
            'Qty (km/m/nos)',
            `Contract (${sec.currencyUnit})`,
            `Paid (${sec.currencyUnit})`,
            'Phys %',
            'Fin %',
          ],
        ],
        body: sec.stats.groupBreakdown.map((g) => {
          const qtyParts: string[] = [];
          if (g.lengthKm > 0) qtyParts.push(`${formatPlainNum(g.lengthKm, 2)} km`);
          if (g.lengthM > 0) qtyParts.push(`${formatPlainNum(g.lengthM, 1)} m`);
          if (g.nos > 0) qtyParts.push(`${g.nos} nos`);
          return [
            pdfSafeText(g.groupName),
            String(g.schemeCount),
            String(g.completedCount),
            qtyParts.join(', ') || '—',
            formatPlainNum(g.contractAmount, 2),
            formatPlainNum(g.amountPaid, 2),
            `${g.avgPhysicalProgress}%`,
            `${g.financialProgress}%`,
          ];
        }),
        columnStyles: {
          1: { halign: 'right' },
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'right' },
          7: { halign: 'right' },
        },
      });
      cursorY = getLastAutoTableY(doc) + 5;
    }

    // Detailed Scheme Table (if enabled and rows exist)
    if (report.includeDetailedTable && sec.schemes.length > 0) {
      if (cursorY > pageHeight - 36) {
        doc.addPage();
        cursorY = 16;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 118, 110);
      doc.text(
        `Scheme-Wise Progress Details (${sec.schemes.length} rows)`,
        margin,
        cursorY + 3
      );
      cursorY += 5;

      autoTable(doc, {
        startY: cursorY,
        margin: { left: margin, right: margin },
        theme: 'grid',
        styles: {
          fontSize: 7,
          cellPadding: 1.8,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.15,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        head: [
          [
            'Sl',
            'Package / ID',
            'Scheme Name & Location',
            'Contractor',
            'Qty',
            `Contract (${sec.currencyUnit})`,
            `Paid (${sec.currencyUnit})`,
            'Phys %',
            'Status',
          ],
        ],
        body: sec.schemes.map((s) => {
          const qty =
            s.lengthKm > 0
              ? `${formatPlainNum(s.lengthKm, 2)} km`
              : s.lengthM > 0
                ? `${formatPlainNum(s.lengthM, 1)} m`
                : s.nos > 0
                  ? `${s.nos} nos`
                  : '—';
          const pkg = [s.packageNo, s.roadId].filter(Boolean).join('\n');
          const loc = [s.groupName, s.subGroup].filter(Boolean).join(' · ');
          const nameWithLoc = loc
            ? `${pdfSafeText(s.schemeName)}\n[${pdfSafeText(loc)}]`
            : pdfSafeText(s.schemeName);
          return [
            s.slNo || '—',
            pdfSafeText(pkg) || '—',
            nameWithLoc,
            pdfSafeText(s.contractor) || '—',
            qty,
            formatPlainNum(s.contractAmount, 2),
            formatPlainNum(s.amountPaid, 2),
            `${s.physicalProgress}%`,
            pdfSafeText(s.status),
          ];
        }),
        columnStyles: {
          0: { cellWidth: 9 },
          1: { cellWidth: 34 },
          2: { cellWidth: useLandscape ? 82 : 52 },
          3: { cellWidth: useLandscape ? 36 : 24 },
          4: { cellWidth: 16, halign: 'right' },
          5: { cellWidth: 26, halign: 'right' },
          6: { cellWidth: 26, halign: 'right' },
          7: { cellWidth: 13, halign: 'right' },
          8: { cellWidth: 20, fontStyle: 'bold' },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 8) {
            const val = String(data.cell.raw || '');
            if (val === 'Completed') data.cell.styles.textColor = [4, 120, 87];
            else if (val === 'Time Expired') data.cell.styles.textColor = [180, 83, 9];
            else if (val === 'Cancelled') data.cell.styles.textColor = [190, 18, 60];
            else data.cell.styles.textColor = [3, 105, 161];
          }
        },
      });
      cursorY = getLastAutoTableY(doc) + 7;
    } else if (idx < report.sections.length - 1) {
      cursorY += 3;
    }
  });

  // Page numbers & clean footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'LGED Khulna Progress Tracker · Generated by Tuk-Tuk AI',
      margin,
      pageHeight - 6
    );
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 6,
      { align: 'right' }
    );
  }

  const safeFileSlug = safeTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const dateStamp = new Date().toISOString().slice(0, 10);
  doc.save(`${safeFileSlug || 'lged_khulna_report'}_${dateStamp}.pdf`);
}
