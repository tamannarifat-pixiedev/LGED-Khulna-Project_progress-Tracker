import { useState, useMemo, type ReactNode } from 'react';
import {
  ArrowLeft,
  Download,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  Check,
  Table2,
  BarChart3,
  Edit3,
  Wallet,
  UserCheck,
} from 'lucide-react';
import { FundEntry, Project, SchemeRow, SchemeStatus } from '../types';
import {
  computeSummary,
  deriveStatusFromRow,
  formatCurrency,
  formatPlainNumber,
  formatShortDate,
  groupSchemesBy,
} from '../utils/calculations';
import { exportProjectToExcel } from '../utils/excelIO';
import { StatusText } from './StatusText';

interface ProjectDetailViewProps {
  project: Project;
  readOnly?: boolean;
  onBack: () => void;
  onEditProjectInfo: () => void;
  onOpenAddScheme: () => void;
  onOpenEditScheme: (scheme: SchemeRow) => void;
  onDeleteScheme: (scheme: SchemeRow) => void;
  onQuickUpdateScheme: (schemeId: string, patch: Partial<SchemeRow>) => void;
  onOpenImportExcel: () => void;
  onUpdateFundLedger: (entries: FundEntry[], cashInHand: number) => void;
}

type ViewTab = 'report' | 'inline-edit' | 'summary' | 'funds';

export function ProjectDetailView({
  project,
  readOnly = false,
  onBack,
  onEditProjectInfo,
  onOpenAddScheme,
  onOpenEditScheme,
  onDeleteScheme,
  onQuickUpdateScheme,
  onOpenImportExcel,
  onUpdateFundLedger,
}: ProjectDetailViewProps) {
  const [activeTab, setActiveTab] = useState<ViewTab>('report');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<SchemeStatus | 'ALL'>('ALL');
  const [groupSections, setGroupSections] = useState(true);

  // Fund ledger inline add state (for VRRP or projects with funds)
  const [newFundDate, setNewFundDate] = useState('');
  const [newFundAmount, setNewFundAmount] = useState('');
  const [newFundNote, setNewFundNote] = useState('');

  const summary = useMemo(() => computeSummary(project.schemes), [project.schemes]);

  const allGroups = useMemo(() => {
    const set = new Set<string>();
    for (const s of project.schemes) {
      set.add(s.groupName?.trim() || 'General');
    }
    return Array.from(set);
  }, [project.schemes]);

  const filteredSchemes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return project.schemes.filter((s) => {
      if (selectedGroup !== 'ALL' && (s.groupName?.trim() || 'General') !== selectedGroup) {
        return false;
      }
      if (
        selectedStatus !== 'ALL' &&
        String(s.status).trim().toLowerCase() !== selectedStatus.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.schemeName.toLowerCase().includes(q) ||
        s.packageNo.toLowerCase().includes(q) ||
        s.roadId.toLowerCase().includes(q) ||
        s.contractor.toLowerCase().includes(q) ||
        (s.tenderId || '').toLowerCase().includes(q) ||
        (s.subGroup || '').toLowerCase().includes(q) ||
        s.groupName.toLowerCase().includes(q)
      );
    });
  }, [project.schemes, searchQuery, selectedGroup, selectedStatus]);

  const groupedSections = useMemo(
    () => groupSchemesBy(filteredSchemes),
    [filteredSchemes]
  );

  const allGroupSummaries = useMemo(
    () => groupSchemesBy(project.schemes),
    [project.schemes]
  );

  const hasFundTab = Boolean(project.fundEntries && project.fundEntries.length > 0);
  const totalFundReceived = useMemo(
    () => (project.fundEntries || []).reduce((acc, f) => acc + (Number(f.amount) || 0), 0),
    [project.fundEntries]
  );

  const handleInlineNumber = (
    row: SchemeRow,
    field: 'physicalProgress' | 'financialProgress' | 'amountPaid' | 'remainingPayment',
    rawVal: string
  ) => {
    const num = rawVal === '' ? 0 : parseFloat(rawVal);
    if (!Number.isFinite(num)) return;

    if (field === 'physicalProgress') {
      const clamped = Math.max(0, Math.min(100, Math.round(num)));
      const nextStatus = deriveStatusFromRow({
        physicalProgress: clamped,
        status: row.status,
        remarks: row.remarks,
      });
      onQuickUpdateScheme(row.id, {
        physicalProgress: clamped,
        status: nextStatus,
      });
    } else if (field === 'financialProgress') {
      onQuickUpdateScheme(row.id, {
        financialProgress: Math.max(0, Math.min(100, Math.round(num))),
      });
    } else if (field === 'amountPaid') {
      const rem = Math.max(0, Math.round((row.contractAmount - num) * 100) / 100);
      const fin =
        row.contractAmount > 0
          ? Math.min(100, Math.round((num / row.contractAmount) * 100))
          : row.financialProgress;
      onQuickUpdateScheme(row.id, {
        amountPaid: num,
        remainingPayment: rem,
        financialProgress: fin,
      });
    } else {
      onQuickUpdateScheme(row.id, { remainingPayment: num });
    }
  };

  const handleAddFundEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newFundAmount);
    if (!newFundDate.trim() || !Number.isFinite(amt)) return;
    const nextEntries: FundEntry[] = [
      ...(project.fundEntries || []),
      {
        id: `fund-${Date.now()}`,
        date: newFundDate.trim(),
        amount: amt,
        note: newFundNote.trim(),
      },
    ];
    onUpdateFundLedger(nextEntries, project.cashInHand || 0);
    setNewFundDate('');
    setNewFundAmount('');
    setNewFundNote('');
  };

  const handleDeleteFundEntry = (fundId: string) => {
    const nextEntries = (project.fundEntries || []).filter((f) => f.id !== fundId);
    onUpdateFundLedger(nextEntries, project.cashInHand || 0);
  };

  const renderSchemeRows = (rows: SchemeRow[]) =>
    rows.map((row) => {
      const isInline = !readOnly && activeTab === 'inline-edit';
      return (
        <tr
          key={row.id}
          className="hover:bg-slate-50/90 transition-colors align-top"
        >
          <td className="px-3 py-2.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
            {row.slNo || '—'}
          </td>
          <td className="px-3 py-2.5 text-xs whitespace-nowrap">
            <div className="font-mono text-slate-800">{row.packageNo || '—'}</div>
            {(row.roadId || row.tenderId) && (
              <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                {[row.roadId, row.tenderId ? `TID ${row.tenderId}` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </td>
          <td className="px-3 py-2.5 text-xs min-w-[260px] max-w-[360px]">
            <div className="font-medium text-slate-900 leading-snug">
              {row.schemeName}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {[row.groupName, row.subGroup].filter(Boolean).join(' · ')}
            </div>
            {row.updatedByName && (
              <div
                className="text-[10px] text-teal-700 mt-1 flex items-center gap-1"
                title={`Last updated by ${row.updatedByName}${
                  row.updatedAt ? ` on ${formatShortDate(row.updatedAt)}` : ''
                }`}
              >
                <UserCheck className="h-3 w-3 shrink-0" />
                <span className="truncate">Updated by {row.updatedByName}</span>
                {row.updatedAt && (
                  <span className="text-slate-400 shrink-0">
                    · {formatShortDate(row.updatedAt)}
                  </span>
                )}
              </div>
            )}
          </td>
          <td className="px-3 py-2.5 text-xs text-slate-700 min-w-[140px] max-w-[200px]">
            <div className="leading-snug">{row.contractor || '—'}</div>
          </td>
          <td className="px-3 py-2.5 text-xs text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
            {row.lengthKm > 0
              ? `${formatPlainNumber(row.lengthKm, 3)} km`
              : row.lengthM > 0
                ? `${formatPlainNumber(row.lengthM, 1)} m`
                : row.nos > 0
                  ? `${row.nos} nos`
                  : '—'}
          </td>
          <td className="px-3 py-2.5 text-xs text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
            {formatCurrency(row.contractAmount, project.currencyUnit)}
          </td>
          <td className="px-3 py-2.5 text-xs text-right font-mono text-teal-700 tabular-nums whitespace-nowrap">
            {isInline ? (
              <input
                type="number"
                step="0.01"
                value={row.amountPaid}
                onChange={(e) => handleInlineNumber(row, 'amountPaid', e.target.value)}
                className="w-28 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs focus:border-teal-600 focus:outline-none"
              />
            ) : (
              formatCurrency(row.amountPaid, project.currencyUnit)
            )}
          </td>
          <td className="px-3 py-2.5 text-xs text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
            {isInline ? (
              <input
                type="number"
                step="0.01"
                value={row.remainingPayment}
                onChange={(e) =>
                  handleInlineNumber(row, 'remainingPayment', e.target.value)
                }
                className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs focus:border-teal-600 focus:outline-none"
              />
            ) : row.remainingPayment > 0 ? (
              formatCurrency(row.remainingPayment, project.currencyUnit)
            ) : (
              '0'
            )}
          </td>
          <td className="px-3 py-2.5 text-xs font-mono text-slate-600 tabular-nums whitespace-nowrap">
            <div>{row.workStartDate || '—'}</div>
            <div className="text-[11px] text-slate-400">
              {row.revisedCompletionDate || row.workCompletionDate || '—'}
            </div>
          </td>
          <td className="px-3 py-2.5 text-xs text-right font-mono tabular-nums whitespace-nowrap">
            {isInline ? (
              <div className="flex items-center justify-end gap-1">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={row.physicalProgress}
                  onChange={(e) =>
                    handleInlineNumber(row, 'physicalProgress', e.target.value)
                  }
                  className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs focus:border-teal-600 focus:outline-none"
                />
                <span className="text-slate-400">%</span>
              </div>
            ) : (
              <div className="inline-flex flex-col items-end gap-1 min-w-[64px]">
                <span className="font-semibold text-slate-900">
                  {row.physicalProgress}%
                </span>
                <div className="w-14 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-teal-600 rounded-full"
                    style={{ width: `${row.physicalProgress}%` }}
                  />
                </div>
              </div>
            )}
          </td>
          <td className="px-3 py-2.5 text-xs text-right font-mono tabular-nums whitespace-nowrap">
            {isInline ? (
              <div className="flex items-center justify-end gap-1">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={row.financialProgress}
                  onChange={(e) =>
                    handleInlineNumber(row, 'financialProgress', e.target.value)
                  }
                  className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs focus:border-teal-600 focus:outline-none"
                />
                <span className="text-slate-400">%</span>
              </div>
            ) : (
              <span className="text-slate-700">{row.financialProgress}%</span>
            )}
          </td>
          <td className="px-3 py-2.5 text-xs whitespace-nowrap">
            {isInline ? (
              <select
                value={row.status}
                onChange={(e) =>
                  onQuickUpdateScheme(row.id, {
                    status: e.target.value as SchemeStatus,
                  })
                }
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs focus:border-teal-600 focus:outline-none"
              >
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                                <option value="Not Started">Not Started</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            ) : (
              <StatusText status={row.status} />
            )}
          </td>
          <td className="px-3 py-2.5 text-xs text-slate-600 min-w-[150px] max-w-[220px]">
            {isInline ? (
              <input
                type="text"
                value={row.remarks}
                onChange={(e) =>
                  onQuickUpdateScheme(row.id, { remarks: e.target.value })
                }
                placeholder="Remarks..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs focus:border-teal-600 focus:outline-none"
              />
            ) : (
              <div className="leading-snug">
                {[row.billType, row.remarks].filter(Boolean).join(' · ') || '—'}
              </div>
            )}
          </td>
          {!readOnly && (
            <td className="px-3 py-2.5 text-right whitespace-nowrap no-print">
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpenEditScheme(row)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-teal-50 hover:text-teal-700 transition-colors"
                  title="Full Edit Scheme"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteScheme(row)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                  title="Delete Scheme"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </td>
          )}
        </tr>
      );
    });

  return (
    <div className="space-y-5">
      {/* Project Header Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-800 no-print"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>All Projects</span>
              </button>
              <span className="no-print">·</span>
              <span className="font-mono font-semibold text-slate-700">
                {project.code}. {project.shortName}
              </span>
              <span>·</span>
              <span>{project.district}</span>
              <span>·</span>
              <span>{project.reportingMonth}</span>
              <span>·</span>
              <span>{project.financialYear}</span>
              <span>·</span>
              <span>Unit: {project.currencyUnit === 'Lakh' ? 'Tk. in Lakh' : 'BDT (৳)'}</span>
            </div>

            <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
              {project.fullName}
            </h1>

            {project.description && (
              <p className="text-xs text-slate-500 max-w-3xl leading-relaxed">
                {project.description}
              </p>
            )}
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={onEditProjectInfo}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit Project</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenImportExcel}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import Excel</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => exportProjectToExcel(project)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export .xlsx</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>

            {!readOnly && (
              <button
                type="button"
                onClick={onOpenAddScheme}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Scheme</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Total Schemes</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {summary.totalSchemes}
            </span>
            <span className="text-xs font-medium text-emerald-700 tabular-nums">
              {summary.completedCount} done
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {summary.inProgressCount} active · {summary.delayedCount} expired · {summary.cancelledCount} cancelled
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Physical Scope</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {formatPlainNumber(summary.totalLengthKm, 2)} km
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            Structures: {formatPlainNumber(summary.totalLengthM, 1)} m · {summary.totalNos} nos
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Contract vs Paid</div>
          <div className="mt-1.5 text-lg font-semibold text-slate-900 font-mono tabular-nums truncate">
            {formatCurrency(summary.totalContractAmount, project.currencyUnit)}
          </div>
          <div className="mt-1.5 text-xs font-mono tabular-nums text-teal-700 truncate">
            Paid: {formatCurrency(summary.totalAmountPaid, project.currencyUnit)}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Overall Progress</div>
          <div className="mt-1.5 flex items-baseline gap-3">
            <span className="text-2xl font-semibold text-teal-700 font-mono tabular-nums">
              {summary.avgPhysicalProgress}%
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Fin: {summary.weightedFinancialProgress}%
            </span>
          </div>
          <div className="mt-2 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-teal-600"
              style={{ width: `${summary.avgPhysicalProgress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Mode Switcher + Filter Toolbar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Segmented Mode Tabs */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'report'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Progress Report</span>
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setActiveTab('inline-edit')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === 'inline-edit'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Quick Inline Edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'summary'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{project.groupingLabel} Summary</span>
            </button>
            {hasFundTab && (
              <button
                type="button"
                onClick={() => setActiveTab('funds')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === 'funds'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>Fund Received</span>
              </button>
            )}
          </div>

          {!readOnly && activeTab === 'inline-edit' && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700">
              <Check className="h-3.5 w-3.5" />
              <span>Edits sync live for your team &amp; XEN Sir</span>
            </div>
          )}
        </div>

        {(activeTab === 'report' || activeTab === 'inline-edit') && (
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
            <div className="relative flex-1 min-w-[210px]">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search scheme, road ID, package, tender ID, contractor..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-teal-600 focus:outline-none"
              />
            </div>

            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-teal-600 focus:outline-none"
            >
              <option value="ALL">All {project.groupingLabel}s ({allGroups.length})</option>
              {allGroups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-1">
              {(['ALL', 'Completed', 'In Progress', 'Cancelled'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSelectedStatus(st)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      selectedStatus === st
                        ? 'bg-slate-800 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'ALL' ? 'All Status' : st}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => setGroupSections((prev) => !prev)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                groupSections
                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {groupSections ? `Grouped by ${project.groupingLabel}` : 'Flat Table'}
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area by Tab */}
      {(activeTab === 'report' || activeTab === 'inline-edit') && (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          {filteredSchemes.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <div className="text-sm font-medium text-slate-800">
                {project.schemes.length === 0
                  ? 'No schemes added yet to this project'
                  : 'No schemes match your current filter'}
              </div>
              <p className="text-xs text-slate-500">
                {project.schemes.length === 0
                  ? 'Import an Excel/CSV file or add schemes manually to start tracking.'
                  : 'Try clearing search text or switching Upazila / status filter.'}
              </p>
              {!readOnly && project.schemes.length === 0 && (
                <div className="pt-2 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenImportExcel}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAddScheme}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add First Scheme</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto soft-scroll">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-3">Sl</th>
                    <th className="px-3 py-3">Package / ID</th>
                    <th className="px-3 py-3">Scheme Name & {project.groupingLabel}</th>
                    <th className="px-3 py-3">Contractor</th>
                    <th className="px-3 py-3 text-right">Length</th>
                    <th className="px-3 py-3 text-right">Contract</th>
                    <th className="px-3 py-3 text-right">Paid</th>
                    <th className="px-3 py-3 text-right">Remaining</th>
                    <th className="px-3 py-3">Dates (Start/End)</th>
                    <th className="px-3 py-3 text-right">Phy %</th>
                    <th className="px-3 py-3 text-right">Fin %</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Bill / Remarks</th>
                    {!readOnly && <th className="px-3 py-3 text-right no-print">Edit</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {groupSections
                    ? groupedSections.map((section) => (
                        <FragmentGroup
                          key={section.groupName}
                          section={section}
                          currencyUnit={project.currencyUnit}
                          colSpan={readOnly ? 13 : 14}
                          renderRows={renderSchemeRows}
                        />
                      ))
                    : renderSchemeRows(filteredSchemes)}
                </tbody>
                <tfoot className="bg-slate-100/90 border-t-2 border-slate-200 text-xs font-semibold text-slate-900">
                  <tr>
                    <td colSpan={4} className="px-3 py-3">
                      Filtered Total ({filteredSchemes.length} schemes)
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatPlainNumber(computeSummary(filteredSchemes).totalLengthKm, 2)} km
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(
                        computeSummary(filteredSchemes).totalContractAmount,
                        project.currencyUnit
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-teal-800 whitespace-nowrap">
                      {formatCurrency(
                        computeSummary(filteredSchemes).totalAmountPaid,
                        project.currencyUnit
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(
                        computeSummary(filteredSchemes).totalRemainingPayment,
                        project.currencyUnit
                      )}
                    </td>
                    <td className="px-3 py-3" />
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {computeSummary(filteredSchemes).avgPhysicalProgress}%
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {computeSummary(filteredSchemes).weightedFinancialProgress}%
                    </td>
                    <td colSpan={readOnly ? 2 : 3} className="px-3 py-3" />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Group Summary Tab */}
      {activeTab === 'summary' && (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {project.groupingLabel}-wise Aggregated Progress Summary
              </h3>
              <p className="text-xs text-slate-500">
                Auto-calculated totals across all {project.schemes.length} schemes.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto soft-scroll">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-4 py-3">{project.groupingLabel}</th>
                  <th className="px-4 py-3 text-right">Schemes</th>
                  <th className="px-4 py-3 text-right">Completed</th>
                  <th className="px-4 py-3 text-right">Active</th>
                  <th className="px-4 py-3 text-right">Expired/Cancel</th>
                  <th className="px-4 py-3 text-right">Length (km)</th>
                  <th className="px-4 py-3 text-right">Contract Amount</th>
                  <th className="px-4 py-3 text-right">Amount Paid</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3 text-right">Phy %</th>
                  <th className="px-4 py-3 text-right">Fin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allGroupSummaries.map((g) => (
                  <tr
                    key={g.groupName}
                    onClick={() => {
                      setSelectedGroup(g.groupName);
                      setActiveTab('report');
                    }}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 font-medium text-teal-800">{g.groupName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {g.summary.totalSchemes}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700">
                      {g.summary.completedCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-700">
                      {g.summary.inProgressCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700">
                      {g.summary.delayedCount + g.summary.cancelledCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatPlainNumber(g.summary.totalLengthKm, 2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatCurrency(g.summary.totalContractAmount, project.currencyUnit)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-700">
                      {formatCurrency(g.summary.totalAmountPaid, project.currencyUnit)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                      {formatCurrency(g.summary.totalRemainingPayment, project.currencyUnit)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                      {g.summary.avgPhysicalProgress}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {g.summary.weightedFinancialProgress}%
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-100 border-t-2 border-slate-200 font-semibold text-slate-900">
                <tr>
                  <td className="px-4 py-3">GRAND TOTAL</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {summary.totalSchemes}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700">
                    {summary.completedCount}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-700">
                    {summary.inProgressCount}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700">
                    {summary.delayedCount + summary.cancelledCount}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {formatPlainNumber(summary.totalLengthKm, 2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(summary.totalContractAmount, project.currencyUnit)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-800">
                    {formatCurrency(summary.totalAmountPaid, project.currencyUnit)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(summary.totalRemainingPayment, project.currencyUnit)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {summary.avgPhysicalProgress}%
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {summary.weightedFinancialProgress}%
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Fund Received Ledger Tab (e.g. VRRP) */}
      {activeTab === 'funds' && hasFundTab && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Fund Received Disbursement Ledger
              </h3>
              <span className="font-mono text-xs font-semibold text-teal-700">
                Total Received: {formatCurrency(totalFundReceived, project.currencyUnit)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="px-4 py-2.5">Sl</th>
                    <th className="px-4 py-2.5">Received Date</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5">Note</th>
                    {!readOnly && <th className="px-4 py-2.5 text-right no-print">Remove</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(project.fundEntries || []).map((entry, idx) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-800">{entry.date}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(entry.amount, project.currencyUnit)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">{entry.note || '—'}</td>
                      {!readOnly && (
                        <td className="px-4 py-2.5 text-right no-print">
                          <button
                            type="button"
                            onClick={() => handleDeleteFundEntry(entry.id)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h4 className="text-sm font-semibold text-slate-900">Fund Balance Summary</h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Fund Received</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatCurrency(totalFundReceived, project.currencyUnit)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Paid Across Schemes</span>
                  <span className="font-mono font-semibold text-teal-700">
                    {formatCurrency(summary.totalAmountPaid, project.currencyUnit)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <label className="text-slate-600 font-medium">Cash in Hand</label>
                  {readOnly ? (
                    <span className="font-mono font-semibold text-slate-900">
                      {formatCurrency(project.cashInHand || 0, project.currencyUnit)}
                    </span>
                  ) : (
                    <input
                      type="number"
                      value={project.cashInHand || 0}
                      onChange={(e) =>
                        onUpdateFundLedger(
                          project.fundEntries || [],
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-right font-mono text-xs focus:border-teal-600 focus:outline-none"
                    />
                  )}
                </div>
              </div>
            </div>

            {!readOnly && (
              <form
                onSubmit={handleAddFundEntry}
                className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3 no-print"
              >
                <h4 className="text-sm font-semibold text-slate-900">Add Fund Installment</h4>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="text"
                    required
                    value={newFundDate}
                    onChange={(e) => setNewFundDate(e.target.value)}
                    placeholder="e.g. 15.10.2026"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount ({project.currencyUnit})
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={newFundAmount}
                    onChange={(e) => setNewFundAmount(e.target.value)}
                    placeholder="e.g. 5000000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Memo / Note
                  </label>
                  <input
                    type="text"
                    value={newFundNote}
                    onChange={(e) => setNewFundNote(e.target.value)}
                    placeholder="Optional reference..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-teal-700 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors"
                >
                  Record Fund Entry
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface FragmentGroupProps {
  section: {
    groupName: string;
    rows: SchemeRow[];
    summary: ReturnType<typeof computeSummary>;
  };
  currencyUnit: Project['currencyUnit'];
  colSpan: number;
  renderRows: (rows: SchemeRow[]) => ReactNode;
}

function FragmentGroup({ section, currencyUnit, colSpan, renderRows }: FragmentGroupProps) {
  return (
    <>
      <tr className="bg-slate-50/95 border-y border-slate-200">
        <td colSpan={colSpan} className="px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">
              {section.groupName}
              <span className="ml-2 font-normal text-slate-500 font-mono">
                ({section.summary.totalSchemes} schemes · {section.summary.completedCount} done)
              </span>
            </span>
            <span className="font-mono text-slate-600 tabular-nums">
              Contract: {formatCurrency(section.summary.totalContractAmount, currencyUnit)} · Paid:{' '}
              {formatCurrency(section.summary.totalAmountPaid, currencyUnit)} · Phy:{' '}
              {section.summary.avgPhysicalProgress}%
            </span>
          </div>
        </td>
      </tr>
      {renderRows(section.rows)}
    </>
  );
}
