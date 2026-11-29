import { useState } from 'react';
import { KeyRound, ShieldCheck, User, X, Lock } from 'lucide-react';

interface OfficeKeyModalProps {
  open: boolean;
  /** Message from the bridge (e.g. "the office key is not correct"). */
  errorMessage?: string | null;
  onUnlock: (key: string, name: string, designation: string) => void;
  onCancel?: () => void;
}

/**
 * The lock screen of the tracker.
 *
 * There is no Google sign-in. Instead the office key is asked for once and
 * remembered on this device, together with the name of the person using it -
 * that name is written next to every change so the whole office can see who
 * updated which row.
 */
export function OfficeKeyModal({
  open,
  errorMessage,
  onUnlock,
  onCancel,
}: OfficeKeyModalProps) {
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');

  if (!open) return null;

  const canSubmit = key.trim().length > 0 && name.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onUnlock(key.trim(), name.trim(), designation.trim());
    setKey('');
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 no-print"
      data-office-key-modal
    >
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[2px]" />

      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 border border-teal-200 text-teal-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Office Key</h2>
              <p className="text-xs text-slate-500">LGED Khulna Progress Tracker</p>
            </div>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          <div className="rounded-xl border border-teal-200 bg-teal-50/60 px-3.5 py-3 text-[11px] text-teal-900 leading-relaxed">
            This tracker is for the LGED Khulna office only. Enter the office key you were
            given to open it. <strong>No Google account is needed</strong> - the key is
            remembered on this device, so you only type it once.
          </div>

          {errorMessage && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {errorMessage}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 text-slate-400" />
              Office Key
            </label>
            <input
              type="password"
              autoFocus
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="e.g. QYGZ-2L7P-TFWV-EWTT"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none font-mono tracking-wide"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-slate-400" />
              Your Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Md. Tamin"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Your name is written next to every change you make, so everyone in the office
              can see who updated which scheme.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Designation <span className="text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="e.g. Sub-Engineer"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Unlock the Tracker</span>
          </button>
        </form>
      </div>
    </div>
  );
}
