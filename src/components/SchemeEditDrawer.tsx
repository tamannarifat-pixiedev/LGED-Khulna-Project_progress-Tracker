import { useState, useEffect } from 'react';
import { X, Calculator } from 'lucide-react';
import { CurrencyUnit, SchemeRow, SchemeStatus } from '../types';
import { deriveStatusFromRow } from '../utils/calculations';

interface SchemeEditDrawerProps {
  open: boolean;
  scheme: SchemeRow | null;
  currencyUnit: CurrencyUnit;
  groupingLabel: string;
  existingGroups: string[];
  onClose: () => void;
  onSave: (scheme: SchemeRow) => void;
}

const EMPTY_SCHEME: Omit<SchemeRow, 'id'> = {
  slNo: '',
  groupName: '',
  subGroup: '',
  financialYear: '',
  packageNo: '',
  tenderId: '',
  roadId: '',
  schemeName: '',
  contractor: '',
  startChainage: '',
  endChainage: '',
  lengthKm: 0,
  lengthM: 0,
  nos: 0,
  estimatedCost: 0,
  contractAmount: 0,
  lessAbovePct: '',
  amountPaid: 0,
  remainingPayment: 0,
  workStartDate: '',
  workCompletionDate: '',
  revisedCompletionDate: '',
  actualCompletionDate: '',
  billType: '',
  physicalProgress: 0,
  financialProgress: 0,
  status: 'In Progress',
  remarks: '',
};

export function SchemeEditDrawer({
  open,
  scheme,
  currencyUnit,
  groupingLabel,
  existingGroups,
  onClose,
  onSave,
}: SchemeEditDrawerProps) {
  const [form, setForm] = useState<SchemeRow>({ id: '', ...EMPTY_SCHEME });
  const [autoRemaining, setAutoRemaining] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (scheme) {
      setForm({ ...EMPTY_SCHEME, ...scheme });
      setAutoRemaining(false);
    } else {
      setForm({
        id: `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...EMPTY_SCHEME,
        groupName: existingGroups[0] || 'General',
      });
      setAutoRemaining(true);
    }
  }, [open, scheme, existingGroups]);

  if (!open) return null;

  const unitHint = currencyUnit === 'Lakh' ? 'Tk. in Lakh' : 'BDT ৳';

  const updateNumberField = (
    field: keyof SchemeRow,
    raw: string
  ) => {
    const val = raw === '' ? 0 : parseFloat(raw);
    const num = Number.isFinite(val) ? val : 0;

    setForm((prev) => {
      const next = { ...prev, [field]: num };
      if (autoRemaining && (field === 'contractAmount' || field === 'amountPaid')) {
        const rem = Math.max(0, Math.round((next.contractAmount - next.amountPaid) * 100) / 100);
        next.remainingPayment = rem;
        next.financialProgress =
          next.contractAmount > 0
            ? Math.min(100, Math.round((next.amountPaid / next.contractAmount) * 100))
            : 0;
      }
      if (field === 'physicalProgress') {
        next.physicalProgress = Math.max(0, Math.min(100, num));
        next.status = deriveStatusFromRow(next);
      }
      return next;
    });
  };

  const handleRecalc = () => {
    setForm((prev) => {
      const rem = Math.max(0, Math.round((prev.contractAmount - prev.amountPaid) * 100) / 100);
      const fin =
        prev.contractAmount > 0
          ? Math.min(100, Math.round((prev.amountPaid / prev.contractAmount) * 100))
          : 0;
      const status = deriveStatusFromRow(prev);
      return { ...prev, remainingPayment: rem, financialProgress: fin, status };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.schemeName.trim()) return;
    onSave({
      ...form,
      groupName: form.groupName.trim() || 'General',
      schemeName: form.schemeName.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[2px]">
      <div className="w-full max-w-2xl h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/80">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {scheme ? `Edit Scheme #${scheme.slNo || '—'}` : 'Add New Scheme Row'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Amounts are recorded in <span className="font-medium text-slate-700">{unitHint}</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5 soft-scroll">
          {/* Identification */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sl. No.
              </label>
              <input
                type="text"
                value={form.slNo}
                onChange={(e) => setForm({ ...form, slNo: e.target.value })}
                placeholder="e.g. 1"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {groupingLabel} *
              </label>
              <input
                type="text"
                list="existing-groups-list"
                value={form.groupName}
                onChange={(e) => setForm({ ...form, groupName: e.target.value })}
                placeholder={`Enter ${groupingLabel}`}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
              <datalist id="existing-groups-list">
                {existingGroups.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Work Sub-Category
              </label>
              <input
                type="text"
                value={form.subGroup || ''}
                onChange={(e) => setForm({ ...form, subGroup: e.target.value })}
                placeholder="e.g. Village Road / Bridge"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Package No.
              </label>
              <input
                type="text"
                value={form.packageNo}
                onChange={(e) => setForm({ ...form, packageNo: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                e-Tender ID
              </label>
              <input
                type="text"
                value={form.tenderId || ''}
                onChange={(e) => setForm({ ...form, tenderId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Road ID / Code
              </label>
              <input
                type="text"
                value={form.roadId}
                onChange={(e) => setForm({ ...form, roadId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Scheme / Road Name & Chainage *
            </label>
            <textarea
              required
              rows={2}
              value={form.schemeName}
              onChange={(e) => setForm({ ...form, schemeName: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contractor Name & Address
              </label>
              <input
                type="text"
                value={form.contractor}
                onChange={(e) => setForm({ ...form, contractor: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Financial Year
              </label>
              <input
                type="text"
                value={form.financialYear || ''}
                onChange={(e) => setForm({ ...form, financialYear: e.target.value })}
                placeholder="e.g. 2023-24"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Physical Dimensions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Length (km)
              </label>
              <input
                type="number"
                step="0.001"
                value={form.lengthKm}
                onChange={(e) => updateNumberField('lengthKm', e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Length (m)
              </label>
              <input
                type="number"
                step="0.01"
                value={form.lengthM}
                onChange={(e) => updateNumberField('lengthM', e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Start Chainage
              </label>
              <input
                type="text"
                value={form.startChainage || ''}
                onChange={(e) => setForm({ ...form, startChainage: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                End Chainage
              </label>
              <input
                type="text"
                value={form.endChainage || ''}
                onChange={(e) => setForm({ ...form, endChainage: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Financial Numbers */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Financial Details ({unitHint})
              </span>
              <button
                type="button"
                onClick={handleRecalc}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 transition-colors"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>Auto-Calculate</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Estimated Cost ({unitHint})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.estimatedCost}
                  onChange={(e) => updateNumberField('estimatedCost', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Contract Amount ({unitHint})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.contractAmount}
                  onChange={(e) => updateNumberField('contractAmount', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Amount Paid ({unitHint})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.amountPaid}
                  onChange={(e) => updateNumberField('amountPaid', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Remaining Payment ({unitHint})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.remainingPayment}
                  onChange={(e) => {
                    setAutoRemaining(false);
                    updateNumberField('remainingPayment', e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Progress & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Physical Progress (%)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={form.physicalProgress}
                  onChange={(e) => updateNumberField('physicalProgress', e.target.value)}
                  className="flex-1 accent-teal-700"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.physicalProgress}
                  onChange={(e) => updateNumberField('physicalProgress', e.target.value)}
                  className="w-16 rounded-xl border border-slate-200 px-2 py-1.5 text-sm font-mono text-right focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Financial Progress (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.financialProgress}
                onChange={(e) => updateNumberField('financialProgress', e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as SchemeStatus })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                <option value="Time Expired">Time Expired</option>
                <option value="Not Started">Not Started</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {/* Dates & Bill Type */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Start / Agreement Date
              </label>
              <input
                type="text"
                value={form.workStartDate}
                onChange={(e) => setForm({ ...form, workStartDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contract Completion
              </label>
              <input
                type="text"
                value={form.workCompletionDate}
                onChange={(e) => setForm({ ...form, workCompletionDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Revised / Ext. Date
              </label>
              <input
                type="text"
                value={form.revisedCompletionDate || ''}
                onChange={(e) =>
                  setForm({ ...form, revisedCompletionDate: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bill Type
              </label>
              <input
                type="text"
                value={form.billType || ''}
                onChange={(e) => setForm({ ...form, billType: e.target.value })}
                placeholder="e.g. Final / 3rd R/A"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Remarks / Present Activity
            </label>
            <textarea
              rows={2}
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 shadow-xs"
            >
              {scheme ? 'Save Changes' : 'Add Scheme'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
