import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Menu,
  Plus,
  CheckCircle2,
  X,
  FileSpreadsheet,
  Users,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Lock,
  KeyRound,
} from 'lucide-react';
import { INITIAL_PROJECTS } from './data/initialProjects';
import { FundEntry, Project, ProjectPreset, SchemeRow } from './types';
import { Sidebar } from './components/Sidebar';
import { ProjectsOverview } from './components/ProjectsOverview';
import { ProjectDetailView } from './components/ProjectDetailView';
import { ProjectModal } from './components/ProjectModal';
import { SchemeEditDrawer } from './components/SchemeEditDrawer';
import { ImportExcelModal } from './components/ImportExcelModal';
import { ConfirmModal } from './components/ConfirmModal';
import { GoogleSheetDbModal } from './components/GoogleSheetDbModal';
import { OfficeKeyModal } from './components/OfficeKeyModal';
import { TuktukChatWidget } from './components/TuktukChatWidget';
import {
  getLocalDesignation,
  getLocalDisplayName,
  setLocalDesignation,
  setLocalDisplayName,
} from './utils/localProfile';
import {
  buildSpreadsheetUrl,
  clearOfficeKey,
  extractSpreadsheetId,
  getOfficeKey,
  hasOfficeKey,
  isBridgeConfigured,
  LinkedSheetInfo,
  loadLinkedSheetInfo,
  OfficeKeyError,
  saveLinkedSheetInfo,
  setOfficeKey,
} from './utils/sheetsBridge';
import {
  deleteProjectFromSheet,
  loadSheetProjects,
  resolveSheetId,
  seedSheetWithProjects,
  writeProjectToSheet,
} from './utils/sheetsStore';

function describeSheetError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (lower.includes('not configured')) {
    return 'The Google Sheet bridge is not set up yet. Open "Google Sheet DB" and paste the Apps Script web app URL - after that no sign-in is needed.';
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('permission')) {
    return 'The bridge refused the request. Check that the Apps Script deployment is set to "Who has access: Anyone".';
  }
  if (lower.includes('404') || lower.includes('not found')) {
    return 'The bridge URL looks wrong. It must be the Web app URL that ends with /exec.';
  }
  if (lower.includes('network') || lower.includes('failed to fetch') || lower.includes('could not reach')) {
    return 'Network error. Check your internet connection and try again.';
  }
  return raw || 'Could not reach the Google Sheet.';
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Modals & Drawers
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [modalPreset, setModalPreset] = useState<ProjectPreset | null>(null);

  const [schemeDrawerOpen, setSchemeDrawerOpen] = useState(false);
  const [editingScheme, setEditingScheme] = useState<SchemeRow | null>(null);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [sheetsModalOpen, setSheetsModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  // The office key lock. There is no Google sign-in: the key is the password
  // of the tracker and it is remembered on this device.
  const [isUnlocked, setIsUnlocked] = useState(() => hasOfficeKey());
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);

  // Google Sheet bridge - the shared Sheet is the database, no sign-in needed
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [linkedSheet, setLinkedSheet] = useState<LinkedSheetInfo | null>(loadLinkedSheetInfo);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Per-device profile
  const [displayNameInput, setDisplayNameInput] = useState(() => getLocalDisplayName());
  const [designationInput, setDesignationInput] = useState(() => getLocalDesignation());

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    onConfirm: () => {},
  });

  const [toast, setToast] = useState<string | null>(null);

  // Load the live database from the shared Google Sheet.
  // No sign-in: the Apps Script bridge reads the sheet as its owner.
  const loadFromSheet = useCallback(async (showSpinner = true) => {
    if (showSpinner) setIsLoadingData(true);
    setDataError(null);

    try {
      const { projects: loaded, initialized } = await loadSheetProjects();

      // First run: the sheet has no data yet -> write the built-in LGED Khulna
      // projects into it, so the very first user already sees the real data.
      if (!initialized) {
        await seedSheetWithProjects(INITIAL_PROJECTS);
        setProjects(INITIAL_PROJECTS);
        showToast('The Google Sheet was filled with the default LGED Khulna projects');
      } else {
        setProjects(loaded.length > 0 ? loaded : INITIAL_PROJECTS);
      }

      setLinkedSheet((prev) =>
        prev ?? {
          spreadsheetId: resolveSheetId() || '',
          title: 'LGED Khulna Progress Tracker Sheet',
          spreadsheetUrl: buildSpreadsheetUrl(resolveSheetId() || ''),
        }
      );
      return loaded.length > 0 ? loaded : INITIAL_PROJECTS;
    } catch (err) {
      // The bridge refused us because of the office key -> ask for it.
      if (err instanceof OfficeKeyError) {
        setIsUnlocked(false);
        setKeyError(err.message);
        setKeyModalOpen(true);
        setDataError(null);
        return null;
      }
      setProjects(INITIAL_PROJECTS);
      setDataError(describeSheetError(err));
      return null;
    } finally {
      if (showSpinner) setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!isBridgeConfigured()) {
      setProjects(INITIAL_PROJECTS);
      setIsLoadingData(false);
      setDataError(
        'The Google Sheet bridge is not configured yet. Open "Google Sheet DB" and paste the Apps Script web app URL.'
      );
      return;
    }
    // No office key on this device yet -> ask for it before loading anything.
    if (!hasOfficeKey()) {
      setKeyModalOpen(true);
      setIsLoadingData(false);
      setProjects(INITIAL_PROJECTS);
      return;
    }
    void loadFromSheet();
  }, [loadFromSheet]);

  // Keep the sheet in sync with other team members (auto refresh every 45s).
  useEffect(() => {
    if (!isBridgeConfigured()) return;
    const timer = window.setInterval(() => {
      void loadFromSheet(false);
    }, 45000);
    return () => window.clearInterval(timer);
  }, [loadFromSheet]);

  // Support opening shared mobile sync URL (?sheetId=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const rawSheetId = params.get('sheetId');
      if (rawSheetId) {
        const cleanId = extractSpreadsheetId(rawSheetId);
        if (cleanId) {
          const existing = loadLinkedSheetInfo();
          if (!existing || existing.spreadsheetId !== cleanId) {
            const linked: LinkedSheetInfo = {
              spreadsheetId: cleanId,
              title: existing?.title || 'Shared LGED Khulna Google Sheet',
              spreadsheetUrl: buildSpreadsheetUrl(cleanId),
            };
            saveLinkedSheetInfo(linked);
            setLinkedSheet(linked);
          }
          setSheetsModalOpen(true);
        }
        params.delete('sheetId');
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // Ignore URL parsing issues
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const handleSaveProfile = () => {
    setLocalDisplayName(displayNameInput);
    setLocalDesignation(designationInput);
    showToast('Profile saved on this device');
    setAccountModalOpen(false);
  };

  /**
   * Unlocks the tracker with the office key.
   *
   * The key is checked by the Apps Script bridge itself, so a wrong key is
   * rejected there - the app never stores anything it could not open. The name
   * is stored on this device and written next to every change.
   */
  const handleUnlock = async (key: string, name: string, designation: string) => {
    setIsUnlocking(true);
    setKeyError(null);

    // Try the key before keeping it.
    const previousKey = getOfficeKey();
    setOfficeKey(key);
    setLocalDisplayName(name);
    setLocalDesignation(designation);
    setDisplayNameInput(name);
    setDesignationInput(designation);

    try {
      const { projects: loaded, initialized } = await loadSheetProjects();
      if (!initialized) {
        await seedSheetWithProjects(INITIAL_PROJECTS);
        setProjects(INITIAL_PROJECTS);
        showToast('The Google Sheet was filled with the default LGED Khulna projects');
      } else {
        setProjects(loaded.length > 0 ? loaded : INITIAL_PROJECTS);
      }
      setIsUnlocked(true);
      setKeyModalOpen(false);
      setKeyError(null);
      setDataError(null);
      showToast(`Welcome, ${name}. The office key is saved on this device.`);
    } catch (err) {
      // The key was wrong - do not keep it.
      setOfficeKey(previousKey);
      setKeyError(
        err instanceof OfficeKeyError
          ? err.message
          : 'Could not reach the Google Sheet. Please check your connection.'
      );
    } finally {
      setIsUnlocking(false);
    }
  };

  /** Forgets the office key on this device and locks the app again. */
  const handleLock = () => {
    clearOfficeKey();
    setIsUnlocked(false);
    setKeyError(null);
    setKeyModalOpen(true);
    setProjects(INITIAL_PROJECTS);
    showToast('This device is locked. Enter the office key to continue.');
  };

  /**
   * Writes one project to the shared Google Sheet.
   *
   * Every edit in the app funnels through here, so a change in the progress
   * report is saved into the sheet automatically - no save button, no sign-in.
   * The local state is updated first so the UI stays responsive, and a failed
   * write is reported instead of silently losing the change.
   */
  const persistProject = async (project: Project): Promise<boolean> => {
    if (!isBridgeConfigured()) {
      showToast('The Google Sheet bridge is not set up yet - open "Google Sheet DB".');
      return false;
    }
    setIsSaving(true);
    try {
      await writeProjectToSheet(project, displayNameInput);
      setLastSavedAt(new Date().toISOString());
      return true;
    } catch (err) {
      if (err instanceof OfficeKeyError) {
        // The key stopped working (it may have been changed) -> ask again.
        setIsUnlocked(false);
        setKeyError(err.message);
        setKeyModalOpen(true);
        return false;
      }
      showToast(`Saved in this browser, but the Google Sheet could not be updated: ${describeSheetError(err)}`);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // Everybody can edit - the sheet permissions are handled by the bridge.
  const readOnly = false;

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const existingProjectCodes = useMemo(
    () => projects.map((p) => p.code),
    [projects]
  );

  const existingGroupsForActive = useMemo(() => {
    if (!activeProject) return [];
    const set = new Set<string>();
    for (const s of activeProject.schemes) {
      if (s.groupName) set.add(s.groupName);
    }
    return Array.from(set);
  }, [activeProject]);

  /** Applies a change to the local project list. */
  const applyProjectChange = (projectId: string, mutate: (p: Project) => Project) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...mutate(p), updatedAt: new Date().toISOString() } : p))
    );
  };

  // Project CRUD
  const handleSaveProject = async (saved: Project) => {
    const isNew = !editingProject;
    const next: Project = { ...saved, updatedAt: new Date().toISOString() };

    setProjects((prev) => {
      const idx = prev.findIndex((p) => p.id === next.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = next;
        return copy;
      }
      return [...prev, next];
    });

    setProjectModalOpen(false);
    setEditingProject(null);
    setModalPreset(null);
    setActiveProjectId(next.id);
    showToast(isNew ? `Added project ${next.code}. ${next.shortName}` : `Updated ${next.shortName}`);

    await persistProject(next);
  };

  const handleRequestDeleteProject = (proj: Project) => {
    setConfirmState({
      open: true,
      title: `Delete ${proj.code}. ${proj.shortName}?`,
      message: `This will remove "${proj.fullName}" and its ${proj.schemes.length} scheme rows from the shared Google Sheet. You can export a backup first if needed.`,
      confirmLabel: 'Delete Project',
      destructive: true,
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, open: false }));
        setProjects((prev) => prev.filter((p) => p.id !== proj.id));
        if (activeProjectId === proj.id) setActiveProjectId(null);

        const sheetId = resolveSheetId();
        if (!sheetId) {
          showToast(`Deleted ${proj.shortName} from this browser`);
          return;
        }
        void deleteProjectFromSheet(proj.id)
          .then(() => showToast(`Deleted ${proj.shortName} from the Google Sheet`))
          .catch((err) => {
            showToast(`Removed locally, but the Google Sheet could not be updated: ${describeSheetError(err)}`);
          });
      },
    });
  };

  // Scheme CRUD inside active project
  const handleSaveScheme = async (savedScheme: SchemeRow) => {
    if (!activeProject) return;
    const isNew = !editingScheme;
    const existingIdx = activeProject.schemes.findIndex((s) => s.id === savedScheme.id);

    const nextSchemes = [...activeProject.schemes];
    const stampedScheme = {
      ...savedScheme,
      updatedByName: displayNameInput || 'Unnamed',
      updatedAt: new Date().toISOString(),
    };
    if (existingIdx >= 0) {
      nextSchemes[existingIdx] = stampedScheme;
    } else {
      nextSchemes.push(stampedScheme);
    }

    const nextProject: Project = {
      ...activeProject,
      schemes: nextSchemes,
      updatedAt: new Date().toISOString(),
      updatedByName: displayNameInput || 'Unnamed',
    };
    applyProjectChange(activeProject.id, () => nextProject);

    setSchemeDrawerOpen(false);
    setEditingScheme(null);
    showToast(isNew ? 'New scheme added' : 'Scheme updated');

    await persistProject(nextProject);
  };

  const handleQuickUpdateScheme = async (schemeId: string, patch: Partial<SchemeRow>) => {
    if (!activeProject) return;
    const stamp = {
      updatedByName: displayNameInput || 'Unnamed',
      updatedAt: new Date().toISOString(),
    };
    const nextSchemes = activeProject.schemes.map((s) =>
      s.id === schemeId ? { ...s, ...patch, ...stamp } : s
    );
    const nextProject: Project = {
      ...activeProject,
      schemes: nextSchemes,
      updatedAt: new Date().toISOString(),
      updatedByName: displayNameInput || 'Unnamed',
    };
    applyProjectChange(activeProject.id, () => nextProject);
    await persistProject(nextProject);
  };

  const handleRequestDeleteScheme = (scheme: SchemeRow) => {
    if (!activeProject) return;
    setConfirmState({
      open: true,
      title: 'Delete Scheme Row?',
      message: `Remove "${scheme.schemeName}" (${scheme.packageNo || 'No package'}) from ${activeProject.shortName}?`,
      confirmLabel: 'Delete Row',
      destructive: true,
      onConfirm: async () => {
        setConfirmState((s) => ({ ...s, open: false }));

        const nextSchemes = activeProject.schemes.filter((s) => s.id !== scheme.id);
        const nextProject: Project = {
          ...activeProject,
          schemes: nextSchemes,
          updatedAt: new Date().toISOString(),
        };
        applyProjectChange(activeProject.id, () => nextProject);
        showToast('Scheme deleted');

        await persistProject(nextProject);
      },
    });
  };

  const handleImportSchemes = async (schemes: SchemeRow[], mode: 'append' | 'replace') => {
    if (!activeProject) return;
    const nextSchemes = mode === 'replace' ? schemes : [...activeProject.schemes, ...schemes];
    const nextProject: Project = {
      ...activeProject,
      schemes: nextSchemes,
      updatedAt: new Date().toISOString(),
    };
    applyProjectChange(activeProject.id, () => nextProject);
    showToast(`Imported ${schemes.length} schemes into ${activeProject.shortName}`);
    await persistProject(nextProject);
  };

  const handleUpdateFundLedger = async (entries: FundEntry[], cashInHand: number) => {
    if (!activeProject) return;
    const nextProject: Project = {
      ...activeProject,
      fundEntries: entries,
      cashInHand,
      updatedAt: new Date().toISOString(),
    };
    applyProjectChange(activeProject.id, () => nextProject);
    await persistProject(nextProject);
  };

  // Backup / Restore / Reset
  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(projects, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LGED_Khulna_Projects_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        showToast('Invalid backup file format');
        return;
      }
      setConfirmState({
        open: true,
        title: 'Restore Backup Data?',
        message: `This will replace the content of the Google Sheet with ${parsed.length} projects from "${file.name}".`,
        confirmLabel: 'Restore Backup',
        onConfirm: () => {
          setConfirmState((s) => ({ ...s, open: false }));
          const restored = parsed as Project[];
          setProjects(restored);
          setActiveProjectId(null);
          showToast(`Restored ${restored.length} projects`);

          const sheetId = resolveSheetId();
          if (!sheetId) return;
          void seedSheetWithProjects(restored)
            .then(() => showToast('Google Sheet updated with the restored data'))
            .catch((err) => {
              showToast(`Restored in this browser, but the Google Sheet could not be updated: ${describeSheetError(err)}`);
            });
        },
      });
    } catch {
      showToast('Could not parse backup JSON');
    }
  };

  const handleRequestResetDefault = () => {
    setConfirmState({
      open: true,
      title: 'Reset to Initial Seeded Data?',
      message: `This restores all ${INITIAL_PROJECTS.length} default LGED Khulna projects (03. VRRP through 17. CRMIDP) in the Google Sheet.`,
      confirmLabel: 'Reset Data',
      destructive: true,
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, open: false }));
        setProjects(INITIAL_PROJECTS);
        setActiveProjectId(null);
        showToast(`Reset to initial ${INITIAL_PROJECTS.length} projects`);

        const sheetId = resolveSheetId();
        if (!sheetId) return;
        void seedSheetWithProjects(INITIAL_PROJECTS)
          .then(() => showToast('Google Sheet reset to the default projects'))
          .catch((err) => {
            showToast(`Reset in this browser, but the Google Sheet could not be updated: ${describeSheetError(err)}`);
          });
      },
    });
  };

  return (
    <div className="min-h-screen flex bg-[#f5f7fa] text-slate-900">
      <Sidebar
        projects={projects}
        activeProjectId={activeProjectId}
        mobileOpen={mobileSidebarOpen}
        readOnly={readOnly}
        linkedSheetTitle={linkedSheet?.title || null}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectOverview={() => setActiveProjectId(null)}
        onSelectProject={(id) => setActiveProjectId(id)}
        onOpenAddProject={() => {
          setEditingProject(null);
          setModalPreset(null);
          setProjectModalOpen(true);
        }}
        onOpenGoogleSheets={() => setSheetsModalOpen(true)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onResetDefault={handleRequestResetDefault}
      />

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 1-row Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => setActiveProjectId(null)}
                className={`truncate transition-colors ${
                  activeProject
                    ? 'text-slate-500 hover:text-slate-900'
                    : 'font-semibold text-slate-900'
                }`}
              >
                All Projects
              </button>
              {activeProject && (
                <>
                  <span className="text-slate-300">/</span>
                  <span className="font-semibold text-slate-900 truncate">
                    {activeProject.code}. {activeProject.shortName}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 px-2"
              title={
                lastSavedAt
                  ? `Last saved to the Google Sheet at ${new Date(lastSavedAt).toLocaleTimeString()}`
                  : 'Changes are saved to the Google Sheet automatically'
              }
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              )}
              <span>{isSaving ? 'Saving...' : 'Auto-saved to Sheet'}</span>
            </span>

            <button
              type="button"
              onClick={() => void loadFromSheet(false)}
              disabled={isLoadingData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:bg-teal-50/40 disabled:opacity-50 transition-colors shrink-0"
              title="Reload the data from the Google Sheet"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-emerald-700 ${isLoadingData ? 'animate-spin' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:bg-teal-50/40 transition-colors whitespace-nowrap shrink-0"
              title="Your name, designation and the database settings"
            >
              <Users className="h-3.5 w-3.5 text-teal-700" />
              <span className="hidden md:inline max-w-[130px] truncate">
                {displayNameInput || 'Team'}
              </span>
            </button>

            {isUnlocked && (
              <button
                type="button"
                onClick={handleLock}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-rose-300 hover:bg-rose-50 transition-colors whitespace-nowrap shrink-0"
                title="Lock this device - forget the office key on this computer"
              >
                <Lock className="h-3.5 w-3.5 text-rose-600" />
                <span className="hidden lg:inline">Lock</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSheetsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:bg-teal-50/40 transition-colors whitespace-nowrap shrink-0"
              title="Connect or manage the shared Google Sheet"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              <span className="hidden sm:inline">
                {linkedSheet ? 'Google Sheet' : 'Connect Sheet'}
              </span>
              <span className="sm:hidden">Sheet</span>
            </button>

            {activeProject ? (
              <button
                type="button"
                onClick={() => {
                  setEditingScheme(null);
                  setSchemeDrawerOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Scheme</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingProject(null);
                  setModalPreset(null);
                  setProjectModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Project</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 max-w-[1600px] w-full mx-auto print-full">
          {!isBridgeConfigured() && (
            <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start gap-3">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold">The database bridge is not set up yet.</div>
                <div className="leading-relaxed">
                  Open <strong>&quot;Google Sheet DB&quot;</strong> and paste the Apps Script web
                  app URL (<span className="font-mono">/exec</span>). After that the app reads
                  and writes the Google Sheet directly - <strong>no sign-in, no account</strong>,
                  and every change is saved automatically.
                </div>
              </div>
            </div>
          )}

          {dataError && (
            <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-3">
              <span className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                {dataError}
              </span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="font-semibold underline shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {!isUnlocked ? (
            // While the tracker is locked, no data is shown at all.
            <div className="rounded-2xl bg-white border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-600">
              <Lock className="h-8 w-8 text-slate-300" />
              <div className="text-sm font-medium text-slate-700">This tracker is locked</div>
              <div className="text-xs text-slate-500 text-center max-w-sm leading-relaxed">
                Enter the office key to open the LGED Khulna Progress Tracker. No Google
                account is needed.
              </div>
              <button
                type="button"
                onClick={() => setKeyModalOpen(true)}
                className="mt-2 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors"
              >
                <KeyRound className="h-4 w-4" />
                <span>Enter Office Key</span>
              </button>
            </div>
          ) : isLoadingData && projects.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-600">
              <Loader2 className="h-6 w-6 animate-spin text-teal-700" />
              <div className="text-sm font-medium">Loading the Google Sheet database...</div>
            </div>
          ) : activeProject ? (
            <ProjectDetailView
              project={activeProject}
              readOnly={readOnly}
              onBack={() => setActiveProjectId(null)}
              onEditProjectInfo={() => {
                setEditingProject(activeProject);
                setModalPreset(null);
                setProjectModalOpen(true);
              }}
              onOpenAddScheme={() => {
                setEditingScheme(null);
                setSchemeDrawerOpen(true);
              }}
              onOpenEditScheme={(scheme) => {
                setEditingScheme(scheme);
                setSchemeDrawerOpen(true);
              }}
              onDeleteScheme={handleRequestDeleteScheme}
              onQuickUpdateScheme={handleQuickUpdateScheme}
              onOpenImportExcel={() => setImportModalOpen(true)}
              onUpdateFundLedger={handleUpdateFundLedger}
            />
          ) : (
            <ProjectsOverview
              projects={projects}
              readOnly={readOnly}
              onOpenProject={(id) => setActiveProjectId(id)}
              onEditProject={(proj) => {
                setEditingProject(proj);
                setModalPreset(null);
                setProjectModalOpen(true);
              }}
              onDeleteProject={handleRequestDeleteProject}
              onAddNewProject={(preset) => {
                setEditingProject(null);
                setModalPreset(preset || null);
                setProjectModalOpen(true);
              }}
            />
          )}
        </main>
      </div>

      {/* Account & Profile Modal */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4 no-print">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900">Your Details</h2>
                <p className="text-xs text-slate-500 truncate">
                  Saved on this device - no sign-in needed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 shrink-0"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="space-y-2.5">
                <div className="rounded-xl border border-teal-200 bg-teal-50/60 px-3 py-2.5 text-[11px] text-teal-900 leading-relaxed">
                  <span className="font-semibold">The Google Sheet is the database.</span> Your
                  name is written next to every change so the team can tell who updated
                  what. Nothing else is needed - there is no account and no password.
                </div>

                <label className="block text-xs font-medium text-slate-700 pt-1">
                  Your Name (shown on every edit)
                </label>
                <input
                  type="text"
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  placeholder="e.g. Md. Rahim"
                  maxLength={120}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                />

                <label className="block text-xs font-medium text-slate-700 pt-1">
                  Designation (Optional)
                </label>
                <input
                  type="text"
                  value={designationInput}
                  onChange={(e) => setDesignationInput(e.target.value)}
                  placeholder="e.g. Executive Engineer (XEN), Khulna"
                  maxLength={120}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="w-full rounded-xl bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors"
                >
                  Save Name & Designation
                </button>
              </div>

              <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setSheetsModalOpen(true);
                    setAccountModalOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Database Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <ProjectModal
        open={projectModalOpen}
        editingProject={editingProject}
        existingCodes={existingProjectCodes}
        initialPreset={modalPreset}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
          setModalPreset(null);
        }}
        onSave={handleSaveProject}
      />

      {activeProject && (
        <>
          <SchemeEditDrawer
            open={schemeDrawerOpen}
            scheme={editingScheme}
            currencyUnit={activeProject.currencyUnit}
            groupingLabel={activeProject.groupingLabel}
            existingGroups={existingGroupsForActive}
            onClose={() => {
              setSchemeDrawerOpen(false);
              setEditingScheme(null);
            }}
            onSave={handleSaveScheme}
          />

          <ImportExcelModal
            open={importModalOpen}
            project={activeProject}
            onClose={() => setImportModalOpen(false)}
            onImportSchemes={handleImportSchemes}
          />
        </>
      )}

      {/* The office key lock - the tracker is only for the office team. */}
      <OfficeKeyModal
        open={keyModalOpen}
        errorMessage={keyError}
        onUnlock={(key, name, designation) => void handleUnlock(key, name, designation)}
      />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        destructive={confirmState.destructive}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      <GoogleSheetDbModal
        open={sheetsModalOpen}
        projects={projects}
        linkedSheet={linkedSheet}
        onClose={() => setSheetsModalOpen(false)}
        onReload={loadFromSheet}
        onSeed={async () => {
          await seedSheetWithProjects(projects);
        }}
        onNotify={showToast}
      />

      <TuktukChatWidget
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={(id) => setActiveProjectId(id)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-4 sm:left-72 z-50 flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg no-print">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
