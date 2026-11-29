import {
  LayoutGrid,
  FolderKanban,
  Plus,
  Download,
  Upload,
  RotateCcw,
  ChevronLeft,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import { Project } from '../types';

interface SidebarProps {
  projects: Project[];
  activeProjectId: string | null;
  mobileOpen: boolean;
  readOnly?: boolean;
  linkedSheetTitle?: string | null;
  onCloseMobile: () => void;
  onSelectOverview: () => void;
  onSelectProject: (id: string) => void;
  onOpenAddProject: () => void;
  onOpenGoogleSheets: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetDefault: () => void;
}

export function Sidebar({
  projects,
  activeProjectId,
  mobileOpen,
  readOnly = false,
  linkedSheetTitle,
  onCloseMobile,
  onSelectOverview,
  onSelectProject,
  onOpenAddProject,
  onOpenGoogleSheets,
  onExportBackup,
  onImportBackup,
  onResetDefault,
}: SidebarProps) {
  const sidebarBody = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            onSelectOverview();
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left group"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white font-semibold text-sm shadow-xs">
            LG
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight text-slate-900 group-hover:text-teal-700 transition-colors">
              LGED Khulna
            </div>
            <div className="text-xs text-slate-500 truncate">
              Project Progress Portal
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5 soft-scroll">
        <div>
          <button
            type="button"
            onClick={() => {
              onSelectOverview();
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              activeProjectId === null
                ? 'bg-teal-50 text-teal-800'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span className="truncate">All Projects</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {projects.length}
            </span>
          </button>
        </div>

        {/* Separated Projects List */}
        <div>
          <div className="flex items-center justify-between px-3 pb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Separated Projects
            </span>
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  onOpenAddProject();
                  onCloseMobile();
                }}
                className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-xs font-medium text-teal-700 hover:bg-teal-50 transition-colors"
                title="Add New Project"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New</span>
              </button>
            )}
          </div>

          <div className="space-y-1">
            {projects.map((proj) => {
              const isActive = activeProjectId === proj.id;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(proj.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                    isActive
                      ? 'bg-teal-700 text-white font-medium shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <FolderKanban
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-teal-100' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">
                      {proj.code}. {proj.shortName}
                    </span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums shrink-0 ${
                      isActive ? 'text-teal-100' : 'text-slate-400'
                    }`}
                  >
                    {proj.schemes.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Tools */}
      <div className="border-t border-slate-200 p-3 space-y-2 bg-slate-50/70">
        {!readOnly && (
          <>
            <button
              type="button"
              onClick={() => {
                onOpenGoogleSheets();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:border-teal-600 hover:bg-teal-50/40 transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <FileSpreadsheet className="h-4 w-4 text-emerald-700 shrink-0" />
                <span className="truncate">
                  {linkedSheetTitle ? linkedSheetTitle : 'Google Sheets DB'}
                </span>
              </span>
              <span className="text-[11px] font-medium text-teal-700 shrink-0">
                {linkedSheetTitle ? 'Sync' : 'Connect'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenAddProject();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors shadow-xs whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Add New Project</span>
            </button>
          </>
        )}

        <div className={`grid gap-1.5 pt-1 ${readOnly ? 'grid-cols-1' : 'grid-cols-3'}`}>
          <button
            type="button"
            onClick={onExportBackup}
            className="flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 transition-colors"
            title="Download full JSON backup of all projects"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>{readOnly ? 'Download JSON Backup' : 'Backup'}</span>
          </button>

          {!readOnly && (
            <>
              <label
                className="flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Restore projects from JSON backup"
              >
                <Upload className="h-3.5 w-3.5 text-slate-500" />
                <span>Restore</span>
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportBackup(file);
                    e.target.value = '';
                  }}
                />
              </label>

              <button
                type="button"
                onClick={onResetDefault}
                className="flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
                title="Reset back to initial seeded projects"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </>
          )}
        </div>

        {activeProjectId !== null && (
          <button
            type="button"
            onClick={() => {
              onSelectOverview();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Back to All Projects</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Static Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0 no-print">
        {sidebarBody}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
}
