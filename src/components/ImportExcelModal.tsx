import { useState } from 'react';
import {
  Upload,
  X,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { Project, SchemeRow } from '../types';
import { parseSpreadsheetOrPdfFile } from '../utils/excelIO';
import { formatCurrency } from '../utils/calculations';

interface ImportExcelModalProps {
  open: boolean;
  project: Project;
  onClose: () => void;
  onImportSchemes: (schemes: SchemeRow[], mode: 'append' | 'replace') => void;
}

export function ImportExcelModal({
  open,
  project,
  onClose,
  onImportSchemes,
}: ImportExcelModalProps) {
  const [parsedSchemes, setParsedSchemes] = useState<SchemeRow[]>([]);
  const [sheetName, setSheetName] = useState('');
  const [fileName, setFileName] = useState('');
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleFile = async (file: File) => {
    setError('');
    setFileName(file.name);
    setIsParsing(true);
    try {
      const result = await parseSpreadsheetOrPdfFile(
        file,
        project.groupingLabel === 'Upazila' ? 'General Upazila' : 'General Component'
      );
      if (result.schemes.length === 0) {
        setError('No valid scheme rows were detected in this file.');
        setParsedSchemes([]);
        return;
      }
      setParsedSchemes(result.schemes);
      setSheetName(result.detectedSheetName);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to parse file. Ensure it is a valid .xlsx, .xls, .csv, or .pdf file.'
      );
      setParsedSchemes([]);
    } finally {
      setIsParsing(false);
    }
  };

  const resetAndClose = () => {
    setParsedSchemes([]);
    setSheetName('');
    setFileName('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Import Progress Sheet · {project.code}. {project.shortName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload an LGED Excel (.xlsx / .xls) or CSV file to append or replace schemes.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 soft-scroll">
          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-8 text-center hover:border-teal-500 hover:bg-teal-50/20 cursor-pointer transition-colors">
            <FileSpreadsheet className="h-8 w-8 text-teal-700 mb-2" />
            <div className="text-sm font-medium text-slate-800">
              {fileName ? fileName : 'Click to select .xlsx, .xls, .csv, or .pdf file'}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Automatically recognizes Sl. No, Package, Road ID, Scheme Name, Contract Value, Paid & Progress %
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 shadow-xs">
              {isParsing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" />
                  <span>Reading file...</span>
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  <span>Browse File</span>
                </>
              )}
            </span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.pdf"
              disabled={isParsing}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = '';
              }}
            />
          </label>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {parsedSchemes.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Detected <strong>{parsedSchemes.length}</strong> schemes from sheet "{sheetName}"
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('append')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      mode === 'append'
                        ? 'bg-teal-700 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    Append ({project.schemes.length} + {parsedSchemes.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('replace')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      mode === 'replace'
                        ? 'bg-amber-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    Replace Existing
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="px-3 py-2">Sl</th>
                      <th className="px-3 py-2">{project.groupingLabel}</th>
                      <th className="px-3 py-2">Package</th>
                      <th className="px-3 py-2">Scheme Name</th>
                      <th className="px-3 py-2 text-right">Contract</th>
                      <th className="px-3 py-2 text-right">Phy %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedSchemes.slice(0, 8).map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono">{s.slNo}</td>
                        <td className="px-3 py-2 text-slate-600">{s.groupName}</td>
                        <td className="px-3 py-2 font-mono text-slate-600">{s.packageNo || '—'}</td>
                        <td className="px-3 py-2 text-slate-800 max-w-xs truncate">{s.schemeName}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatCurrency(s.contractAmount, project.currencyUnit)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">{s.physicalProgress}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedSchemes.length > 8 && (
                  <div className="bg-slate-50 px-3 py-2 text-xs text-slate-500 border-t border-slate-200">
                    Showing first 8 of {parsedSchemes.length} detected rows.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsedSchemes.length === 0}
            onClick={() => {
              onImportSchemes(parsedSchemes, mode);
              resetAndClose();
            }}
            className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
          >
            Confirm Import
          </button>
        </div>
      </div>
    </div>
  );
}
