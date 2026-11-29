import { useState, useEffect } from 'react';
import {
  X,
  FileSpreadsheet,
  ExternalLink,
  CloudUpload,
  CloudDownload,
  Link2,
  Check,
  AlertTriangle,
  Copy,
  Smartphone,
  Save,
  KeyRound,
} from 'lucide-react';
import { Project } from '../types';
import {
  buildSpreadsheetUrl,
  DEFAULT_SHEET_ID,
  getBridgeSecret,
  getScriptUrl,
  LinkedSheetInfo,
  setBridgeSecret,
  setScriptUrl,
} from '../utils/sheetsBridge';
import { formatShortDate } from '../utils/calculations';

interface GoogleSheetDbModalProps {
  open: boolean;
  projects: Project[];
  linkedSheet: LinkedSheetInfo | null;
  onClose: () => void;
  onReload: () => Promise<unknown>;
  onSeed: () => Promise<unknown>;
  onNotify: (msg: string) => void;
}

/**
 * "Google Sheet DB" - the database settings of the tracker.
 *
 * There is no sign-in any more. The app talks to an Apps Script web app that
 * is bound to the sheet, so this modal only needs that one URL. It is stored
 * in this browser, and it can also be baked into the build with
 * VITE_APPS_SCRIPT_URL.
 */
export function GoogleSheetDbModal({
  open,
  projects,
  linkedSheet,
  onClose,
  onReload,
  onSeed,
  onNotify,
}: GoogleSheetDbModalProps) {
  const [scriptUrl, setScriptUrlInput] = useState('');
  const [secret, setSecretInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (open) {
      setScriptUrlInput(getScriptUrl());
      setSecretInput(getBridgeSecret());
      setErrorMsg(null);
      setCopiedLink(false);
    }
  }, [open]);

  if (!open) return null;

  const totalSchemes = projects.reduce((acc, p) => acc + p.schemes.length, 0);
  const sheetUrl = buildSpreadsheetUrl(linkedSheet?.spreadsheetId || DEFAULT_SHEET_ID);

  const handleSaveScriptUrl = () => {
    const clean = scriptUrl.trim();
    if (!clean) {
      setErrorMsg('Please paste the Apps Script web app URL (it ends with /exec).');
      return;
    }
    setScriptUrl(clean);
    setBridgeSecret(secret.trim());
    setErrorMsg(null);
    onNotify('Database settings saved on this device');
  };

  const handleReload = async () => {
    setErrorMsg(null);
    setBusyAction('reload');
    try {
      const loaded = (await onReload()) as Project[] | null;
      onNotify(
        loaded && loaded.length > 0
          ? `Loaded ${loaded.length} projects from the Google Sheet`
          : 'The Google Sheet is empty - use "Save All to Sheet" to fill it.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read the Google Sheet.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSeed = async () => {
    setErrorMsg(null);
    setBusyAction('seed');
    try {
      await onSeed();
      onNotify(`Saved ${projects.length} projects (${totalSchemes} schemes) to the Google Sheet`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not write to the Google Sheet.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyMobileSyncUrl = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('sheetId', linkedSheet?.spreadsheetId || DEFAULT_SHEET_ID);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      onNotify('Link copied! Open it on Android or iPhone - no sign-in needed.');
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      onNotify('Copy failed - share the app link manually.');
    }
  };


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={onClose} />

      <div className="relative z-10 w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Google Sheet Database</h2>
              <p className="text-xs text-slate-500">
                {projects.length} projects &middot; {totalSchemes} schemes &middot; no sign-in
                needed
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto soft-scroll">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. The sheet */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              1. The Google Sheet (the database)
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {linkedSheet?.title || 'LGED Khulna Progress Tracker Sheet'}
                </div>
                <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                  ID: {linkedSheet?.spreadsheetId || DEFAULT_SHEET_ID}
                </div>
                {linkedSheet?.lastSyncedAt && (
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Synced {formatShortDate(linkedSheet.lastSyncedAt)}
                  </div>
                )}
              </div>

              <a
                href={sheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 transition-colors shrink-0"
              >
                <span>Open Sheet</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>


          {/* 2. The bridge */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              2. The bridge (Apps Script web app)
            </div>

            <div className="rounded-xl border border-teal-200 bg-teal-50/60 px-3 py-2.5 text-[11px] text-teal-900 leading-relaxed">
              This URL lets the app read and write the sheet <em>as the sheet owner</em>. That
              is why nobody has to sign in with Google. Deploy the script from
              <strong> Extensions &rarr; Apps Script</strong> with{' '}
              <strong>&quot;Execute as: Me&quot;</strong> and{' '}
              <strong>&quot;Who has access: Anyone&quot;</strong>, then paste the{' '}
              <strong>/exec</strong> URL here.
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Apps Script web app URL
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={scriptUrl}
                  onChange={(e) => setScriptUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfy.../exec"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveScriptUrl}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 shrink-0"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                Shared key (optional - only if you set SHARED_SECRET in the script)
              </label>
              <input
                type="text"
                value={secret}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="leave empty if the script has no secret"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>


          {/* 3. Sync actions */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              3. Sync
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleReload}
                disabled={Boolean(busyAction)}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-800 hover:border-teal-600 hover:bg-teal-50/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <CloudDownload className="h-4 w-4 text-teal-700" />
                <span>{busyAction === 'reload' ? 'Reading Sheet...' : 'Load from Sheet'}</span>
              </button>

              <button
                type="button"
                onClick={handleSeed}
                disabled={Boolean(busyAction)}
                className="flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <CloudUpload className="h-4 w-4" />
                <span>{busyAction === 'seed' ? 'Saving...' : 'Save All to Sheet'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-slate-600">
                <Smartphone className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                <span>
                  Use it on <strong>Android &amp; iPhone</strong> too: copy the link and open it
                  on your phone. Every change is saved to the sheet automatically - no account,
                  no password.
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyMobileSyncUrl}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-start gap-2.5 text-[11px] text-slate-500 leading-relaxed">
              <Link2 className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span>
                The sheet itself can stay private - only the bridge URL needs to be known. The
                script file lives in <span className="font-mono">apps-script/Code.gs</span> of
                this project.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
