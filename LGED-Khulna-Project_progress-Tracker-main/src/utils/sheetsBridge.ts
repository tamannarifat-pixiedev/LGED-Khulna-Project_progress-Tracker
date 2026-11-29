import { Project } from '../types';

/**
 * ---------------------------------------------------------------------------
 *  The Google Sheet bridge
 * ---------------------------------------------------------------------------
 *
 *  The database of this tracker is a Google Sheet. Instead of asking every
 *  user to sign in with Google (which was the old Firebase/OAuth flow), the app
 *  talks to a tiny Google Apps Script web app that is bound to that sheet:
 *
 *      browser  --POST-->  Apps Script web app  --writes-->  Google Sheet
 *
 *  The script runs as the owner of the sheet, so:
 *    - nobody has to sign in,
 *    - nobody has to be added as an editor of the sheet,
 *    - every edit is written straight into the sheet.
 *
 *  The web app URL is the only thing that has to be configured. It can be set
 *  in `.env` (VITE_APPS_SCRIPT_URL) or pasted once in the app, in which case
 *  it is remembered in this browser.
 */

const env = (import.meta.env ?? {}) as Record<string, string | undefined>;

const SCRIPT_URL_KEY = 'lged_khulna_apps_script_url_v1';
const OFFICE_KEY = 'lged_khulna_office_key_v1';
const SECRET_KEY = 'lged_khulna_apps_script_secret_v1';
const LINKED_SHEET_KEY = 'lged_khulna_gsheet_link_v1';

export interface LinkedSheetInfo {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  lastSyncedAt?: string;
}

export interface BridgeResult<T> {
  ok: boolean;
  error?: string;
  /** True when the bridge refused the request because of a missing/wrong key. */
  locked?: boolean;
  data?: T;
}

/** Thrown when the bridge rejects the request because of the office key. */
export class OfficeKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OfficeKeyError';
  }
}

/** The sheet that holds the data. */
export const DEFAULT_SHEET_ID =
  (env.VITE_SHEET_ID || '').trim() || '1TVtvPZ-ewZEPVxkfwYJpwVCbE0yxUyeWUdnYveJrUlA';

/**
 * Optional shared secret. If the Apps Script has `SHARED_SECRET` set to a
 * value, the same value must be given here - otherwise the script rejects the
 * request. Leave it empty when the script has no secret.
 */
const DEFAULT_SECRET = (env.VITE_BRIDGE_SECRET || '').trim();

// ---------------------------------------------------------------------------
//  Configuration stored in this browser
// ---------------------------------------------------------------------------

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable - the value is only needed for this page anyway.
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

/** The Apps Script web app URL that the app talks to. */
export function getScriptUrl(): string {
  const stored = (safeGet(SCRIPT_URL_KEY) || '').trim();
  if (stored) return stored;
  return (env.VITE_APPS_SCRIPT_URL || '').trim();
}

export function setScriptUrl(url: string): void {
  const clean = url.trim();
  if (clean) safeSet(SCRIPT_URL_KEY, clean);
  else safeRemove(SCRIPT_URL_KEY);
}

export function getBridgeSecret(): string {
  const stored = safeGet(SECRET_KEY);
  if (stored !== null) return stored.trim();
  return DEFAULT_SECRET;
}

export function setBridgeSecret(secret: string): void {
  const clean = secret.trim();
  if (clean) safeSet(SECRET_KEY, clean);
  else safeRemove(SECRET_KEY);
}

/**
 * The office key of this tracker.
 *
 * This is the password of the whole app: the Apps Script bridge rejects every
 * request that does not carry it. It is entered once by each team member and
 * remembered on that device only - it is never written into the app bundle,
 * because anyone could read it there from the browser's developer tools.
 */
export function getOfficeKey(): string {
  return (safeGet(OFFICE_KEY) || '').trim();
}

export function setOfficeKey(key: string): void {
  const clean = key.trim();
  if (clean) safeSet(OFFICE_KEY, clean);
  else safeRemove(OFFICE_KEY);
}

/** True when this device already has the office key. */
export function hasOfficeKey(): boolean {
  return getOfficeKey().length > 0;
}

/** Forgets the office key on this device (used by the "Lock" button). */
export function clearOfficeKey(): void {
  safeRemove(OFFICE_KEY);
}

export function isBridgeConfigured(): boolean {
  return getScriptUrl().length > 0;
}

export function buildSpreadsheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
}

/** Extracts the spreadsheet id out of a full Google Sheets URL. */
export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function loadLinkedSheetInfo(): LinkedSheetInfo | null {
  try {
    const raw = safeGet(LINKED_SHEET_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LinkedSheetInfo;
    if (parsed && parsed.spreadsheetId) {
      return {
        spreadsheetId: parsed.spreadsheetId,
        title: parsed.title || 'LGED Khulna Google Sheet',
        spreadsheetUrl: parsed.spreadsheetUrl || buildSpreadsheetUrl(parsed.spreadsheetId),
        lastSyncedAt: parsed.lastSyncedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLinkedSheetInfo(info: LinkedSheetInfo): void {
  safeSet(LINKED_SHEET_KEY, JSON.stringify(info));
}

export function clearLinkedSheetInfo(): void {
  safeRemove(LINKED_SHEET_KEY);
}

// ---------------------------------------------------------------------------
//  Talking to the Apps Script
// ---------------------------------------------------------------------------

async function callBridge<T>(payload: Record<string, unknown>): Promise<BridgeResult<T>> {
  const url = getScriptUrl();
  if (!url) {
    return {
      ok: false,
      error:
        'The Google Sheet bridge is not configured yet. Open "Google Sheet DB" and paste the Apps Script web app URL.',
    };
  }

  const body = JSON.stringify({
    ...payload,
    key: getOfficeKey(),
    secret: getBridgeSecret() || undefined,
  });

  try {
    // "text/plain" keeps the request a simple one, so the browser does not
    // send a CORS preflight that the Apps Script domain would reject.
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
      redirect: 'follow',
    });

    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return {
        ok: false,
        error:
          res.ok === false
            ? `The bridge returned HTTP ${res.status}. Check that the Apps Script deployment is set to "Who has access: Anyone".`
            : 'The bridge returned an unexpected response. Make sure the URL ends with /exec.',
      };
    }

    const result = parsed as BridgeResult<T> & { ok?: boolean; error?: string };
    if (!result || result.ok !== true) {
      const message = result?.error || 'The Google Sheet could not be reached.';
      // The bridge refuses everything when the office key is missing or wrong.
      const locked = /office key|tracker is locked/i.test(message);
      return { ok: false, error: message, locked };
    }
    return { ok: true, data: result.data as T };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: `Could not reach the bridge (${message}). Check your internet connection and the script URL.`,
    };
  }
}

// ---------------------------------------------------------------------------
//  Data operations
// ---------------------------------------------------------------------------

export interface ReadPayload {
  initialized: boolean;
  projects: Project[];
  message?: string;
}

/** Reads every project out of the Google Sheet. */
export async function readProjects(): Promise<ReadPayload> {
  const result = await callBridge<ReadPayload>({ action: 'read' });
  if (!result.ok) {
    if (result.locked) throw new OfficeKeyError(result.error || 'This tracker is locked.');
    throw new Error(result.error || 'Could not read the Google Sheet.');
  }
  return result.data ?? { initialized: false, projects: [] };
}

/** Writes one project (and all of its scheme rows) back to the sheet. */
export async function writeProject(project: Project, editorName?: string): Promise<void> {
  const result = await callBridge<{ tabName: string }>({
    action: 'upsert',
    project,
    editorName: editorName || '',
  });
  if (!result.ok) {
    if (result.locked) throw new OfficeKeyError(result.error || 'This tracker is locked.');
    throw new Error(result.error || 'Could not save to the Google Sheet.');
  }
}

/** Removes one project from the sheet. */
export async function deleteProject(projectId: string): Promise<void> {
  const result = await callBridge<{ deleted: boolean }>({
    action: 'delete',
    projectId,
  });
  if (!result.ok) {
    if (result.locked) throw new OfficeKeyError(result.error || 'This tracker is locked.');
    throw new Error(result.error || 'Could not delete from the Google Sheet.');
  }
}

/** Writes the complete project list - used for the first run, reset and restore. */
export async function seedProjects(projects: Project[]): Promise<void> {
  const result = await callBridge<{ projectCount: number; schemeCount: number }>({
    action: 'seed',
    projects,
  });
  if (!result.ok) {
    if (result.locked) throw new OfficeKeyError(result.error || 'This tracker is locked.');
    throw new Error(result.error || 'Could not seed the Google Sheet.');
  }
}
