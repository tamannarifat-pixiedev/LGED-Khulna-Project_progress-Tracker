import { useState, useEffect } from 'react';
import { X, Upload, CheckCircle2, FileSpreadsheet, Loader2 } from 'lucide-react';
import {
  CurrencyUnit,
  KNOWN_PROJECT_PRESETS,
  Project,
  ProjectPreset,
  SchemeRow,
} from '../types';
import { parseSpreadsheetOrPdfFile } from '../utils/excelIO';

interface ProjectModalProps {
  open: boolean;
  editingProject: Project | null;
  existingCodes: string[];
  initialPreset?: ProjectPreset | null;
  onClose: () => void;
  onSave: (project: Project) => void;
}

export function ProjectModal({
  open,
  editingProject,
  existingCodes,
  initialPreset = null,
  onClose,
  onSave,
}: ProjectModalProps) {
  const [code, setCode] = useState('');
  const [shortName, setShortName] = useState('');
  const [fullName, setFullName] = useState('');
  const [district, setDistrict] = useState('Khulna');
  const [reportingMonth, setReportingMonth] = useState('October / 2026');
  const [financialYear, setFinancialYear] = useState('FY 2026-2027');
  const [currencyUnit, setCurrencyUnit] = useState<CurrencyUnit>('Lakh');
  const [groupingLabel, setGroupingLabel] = useState<'Upazila' | 'Component' | 'Category'>('Upazila');
  const [description, setDescription] = useState('');
  const [importedSchemes, setImportedSchemes] = useState<SchemeRow[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importMessage, setImportMessage] = useState('');
  const [importError, setImportError] = useState('');

  useEffect(() => {
    if (!open) return;
    setIsImporting(false);
    setImportError('');
    setImportMessage('');
    setImportedSchemes([]);

    if (editingProject) {
      setCode(editingProject.code);
      setShortName(editingProject.shortName);
      setFullName(editingProject.fullName);
      setDistrict(editingProject.district);
      setReportingMonth(editingProject.reportingMonth);
      setFinancialYear(editingProject.financialYear);
      setCurrencyUnit(editingProject.currencyUnit);
      setGroupingLabel(editingProject.groupingLabel);
      setDescription(editingProject.description || '');
    } else if (initialPreset) {
      setCode(initialPreset.code);
      setShortName(initialPreset.shortName);
      setFullName(initialPreset.fullName);
      setDistrict('Khulna');
      setReportingMonth('October / 2026');
      setFinancialYear('FY 2026-2027');
      setCurrencyUnit(initialPreset.defaultUnit);
      setGroupingLabel(initialPreset.groupingLabel);
      setDescription('');
    } else {
      setCode('');
      setShortName('');
      setFullName('');
      setDistrict('Khulna');
      setReportingMonth('October / 2026');
      setFinancialYear('FY 2026-2027');
      setCurrencyUnit('Lakh');
      setGroupingLabel('Upazila');
      setDescription('');
    }
  }, [open, editingProject, initialPreset]);

  if (!open) return null;

  const availablePresets = KNOWN_PROJECT_PRESETS.filter(
    (p) => !existingCodes.includes(p.code)
  );

  const handleSelectPreset = (preset: ProjectPreset) => {
    setCode(preset.code);
    setShortName(preset.shortName);
    setFullName(preset.fullName);
    setCurrencyUnit(preset.defaultUnit);
    setGroupingLabel(preset.groupingLabel);
  };

  const handleFileUpload = async (file: File) => {
    setImportError('');
    setImportMessage('');
    setIsImporting(true);
    try {
      const { schemes, detectedSheetName, detectedMeta } =
        await parseSpreadsheetOrPdfFile(
          file,
          groupingLabel === 'Upazila' ? 'General Upazila' : 'General Component'
        );
      if (schemes.length === 0) {
        setImportError(
          'No scheme rows detected in the uploaded file. Check that it contains Road/Scheme rows.'
        );
        return;
      }

      const meta = detectedMeta || {};
      const matchedPreset = KNOWN_PROJECT_PRESETS.find(
        (p) =>
          (meta.code && p.code === meta.code) ||
          (meta.shortName &&
            p.shortName.toLowerCase() === meta.shortName.toLowerCase())
      );

      const fallbackCode =
        meta.code ||
        matchedPreset?.code ||
        String(
          Math.max(
            0,
            ...existingCodes.map((c) => parseInt(c, 10)).filter((n) => !Number.isNaN(n))
          ) + 1
        ).padStart(2, '0');

      const baseFileName = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/^[0-9]+[._\-\s]*/, '')
        .replace(/_/g, ' ')
        .trim();

      const resolvedShortName =
        meta.shortName ||
        matchedPreset?.shortName ||
        baseFileName.split(/\s+/)[0]?.toUpperCase() ||
        'NEW PROJECT';

      const resolvedFullName =
        meta.fullName ||
        matchedPreset?.fullName ||
        baseFileName ||
        resolvedShortName;

      setCode(fallbackCode);
      setShortName(resolvedShortName);
      setFullName(resolvedFullName);
      if (meta.district) setDistrict(meta.district);
      if (meta.reportingMonth) setReportingMonth(meta.reportingMonth);
      if (meta.financialYear) setFinancialYear(meta.financialYear);
      if (meta.currencyUnit) setCurrencyUnit(meta.currencyUnit);
      if (meta.groupingLabel) setGroupingLabel(meta.groupingLabel);

      setImportedSchemes(schemes);
      setImportMessage(
        `Auto-filled "${fallbackCode}. ${resolvedShortName}" with ${schemes.length} schemes from "${detectedSheetName}". Review below and click Create Project.`
      );
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Could not read file. Please upload a valid .xlsx, .xls, .csv, or .pdf file.'
      );
    } finally {
      setIsImporting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shortName.trim() || !fullName.trim()) return;

    const now = new Date().toISOString();
    if (editingProject) {
      onSave({
        ...editingProject,
        code: code.trim() || editingProject.code,
        shortName: shortName.trim(),
        fullName: fullName.trim(),
        district: district.trim() || 'Khulna',
        reportingMonth: reportingMonth.trim() || 'Current',
        financialYear: financialYear.trim() || 'FY 2026-2027',
        currencyUnit,
        groupingLabel,
        description: description.trim(),
        updatedAt: now,
      });
    } else {
      const newProj: Project = {
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: code.trim() || String(existingCodes.length + 1).padStart(2, '0'),
        shortName: shortName.trim(),
        fullName: fullName.trim(),
        district: district.trim() || 'Khulna',
        reportingMonth: reportingMonth.trim() || 'October / 2026',
        financialYear: financialYear.trim() || 'FY 2026-2027',
        currencyUnit,
        groupingLabel,
        description: description.trim(),
        schemes: importedSchemes,
        updatedAt: now,
      };
      onSave(newProj);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editingProject ? `Edit Project · ${editingProject.code}. ${editingProject.shortName}` : 'Add New LGED Project'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {editingProject
                ? 'Update project metadata, reporting month, unit, or grouping.'
                : 'Select an upcoming LGED Khulna project or define a custom project.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5 soft-scroll">
          {/* Top-Level Excel / CSV / PDF Auto-Fill Upload */}
          {!editingProject && (
            <div className="rounded-xl border border-dashed border-teal-300 bg-teal-50/40 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <FileSpreadsheet className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Auto-Fill Project from Excel / CSV / PDF
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Upload `.xlsx`, `.xls`, `.csv`, or `.pdf` — all project details &amp; schemes will fill in automatically.
                    </p>
                  </div>
                </div>
                <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50 cursor-pointer shrink-0 transition-colors shadow-2xs">
                  {isImporting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" />
                      <span>Reading file...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload Excel / PDF</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv,.pdf"
                    disabled={isImporting}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileUpload(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {importMessage && (
                <div className="mt-2.5 flex items-start gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{importMessage}</span>
                </div>
              )}
              {importError && (
                <div className="mt-2.5 text-xs font-medium text-rose-600">
                  {importError}
                </div>
              )}
            </div>
          )}

          {/* Quick Presets when creating */}
          {!editingProject && availablePresets.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Upcoming Folder Projects (One-Click Fill)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availablePresets.map((preset) => {
                  const selected = shortName === preset.shortName && code === preset.code;
                  return (
                    <button
                      key={preset.code}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {preset.code}. {preset.shortName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Project Code
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. 06"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Short Name / Acronym *
              </label>
              <input
                type="text"
                required
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="e.g. CAFDRIRP"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Full Project Title *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Coastal Area Flood Damage Rehabilitation Infrastructure Project"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                District
              </label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Reporting Month
              </label>
              <input
                type="text"
                value={reportingMonth}
                onChange={(e) => setReportingMonth(e.target.value)}
                placeholder="e.g. October / 2026"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Financial Year
              </label>
              <input
                type="text"
                value={financialYear}
                onChange={(e) => setFinancialYear(e.target.value)}
                placeholder="e.g. FY 2026-2027"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Amount Unit
              </label>
              <select
                value={currencyUnit}
                onChange={(e) => setCurrencyUnit(e.target.value as CurrencyUnit)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="BDT">BDT (Exact Taka ৳)</option>
                <option value="Lakh">Tk. in Lakh (Lac)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Primary Report Grouping
              </label>
              <select
                value={groupingLabel}
                onChange={(e) =>
                  setGroupingLabel(e.target.value as 'Upazila' | 'Component' | 'Category')
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="Upazila">Upazila-wise</option>
                <option value="Component">Component-wise</option>
                <option value="Category">Category-wise</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Description / Notes
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional scope summary or notes..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none resize-none"
            />
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isImporting}
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors shadow-xs"
            >
              {editingProject
                ? 'Save Project Info'
                : importedSchemes.length > 0
                  ? `Create Project (${importedSchemes.length} schemes)`
                  : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
