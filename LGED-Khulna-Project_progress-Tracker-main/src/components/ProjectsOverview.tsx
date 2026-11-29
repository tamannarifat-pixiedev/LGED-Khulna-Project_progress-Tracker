import { useState, useMemo } from 'react';
import {
  ArrowRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  FolderPlus,
} from 'lucide-react';
import { KNOWN_PROJECT_PRESETS, Project, ProjectPreset } from '../types';
import { computeSummary, formatCurrency, formatShortDate } from '../utils/calculations';
import { exportProjectToExcel } from '../utils/excelIO';

interface ProjectsOverviewProps {
  projects: Project[];
  readOnly?: boolean;
  onOpenProject: (projectId: string) => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (project: Project) => void;
  onAddNewProject: (preset?: ProjectPreset | null) => void;
}

export function ProjectsOverview({
  projects,
  readOnly = false,
  onOpenProject,
  onEditProject,
  onDeleteProject,
  onAddNewProject,
}: ProjectsOverviewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const portfolio = useMemo(() => {
    let totalSchemes = 0;
    let completedSchemes = 0;
    let inProgressSchemes = 0;
    let delayedOrCancelled = 0;
    let bdtContract = 0;
    let bdtPaid = 0;
    let lakhContract = 0;
    let lakhPaid = 0;

    for (const p of projects) {
      const s = computeSummary(p.schemes);
      totalSchemes += s.totalSchemes;
      completedSchemes += s.completedCount;
      inProgressSchemes += s.inProgressCount;
      delayedOrCancelled += s.delayedCount + s.cancelledCount;
      if (p.currencyUnit === 'Lakh') {
        lakhContract += s.totalContractAmount;
        lakhPaid += s.totalAmountPaid;
      } else {
        bdtContract += s.totalContractAmount;
        bdtPaid += s.totalAmountPaid;
      }
    }

    return {
      totalSchemes,
      completedSchemes,
      inProgressSchemes,
      delayedOrCancelled,
      bdtContract,
      bdtPaid,
      lakhContract,
      lakhPaid,
    };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.shortName.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.district.toLowerCase().includes(q)
    );
  }, [projects, searchQuery]);

  const existingCodes = useMemo(() => projects.map((p) => p.code), [projects]);
  const upcomingPresets = useMemo(
    () => KNOWN_PROJECT_PRESETS.filter((preset) => !existingCodes.includes(preset.code)),
    [existingCodes]
  );

  return (
    <div className="space-y-6">
      {/* Portfolio KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">Active Projects</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {projects.length}
            </span>
            <span className="text-xs text-slate-500">separated workspaces</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Click any project card to open its progress report & editor
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">Total Schemes Tracked</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {portfolio.totalSchemes}
            </span>
            <span className="text-xs text-emerald-700 font-medium tabular-nums">
              {portfolio.completedSchemes} completed
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {portfolio.inProgressSchemes} in progress · {portfolio.delayedOrCancelled} expired / cancelled
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">BDT Projects Value</div>
          <div className="mt-2 text-xl font-semibold text-slate-900 font-mono tabular-nums truncate">
            {formatCurrency(portfolio.bdtContract, 'BDT')}
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums truncate">
            Paid: {formatCurrency(portfolio.bdtPaid, 'BDT')}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">Lakh-Unit Projects Value</div>
          <div className="mt-2 text-xl font-semibold text-slate-900 font-mono tabular-nums truncate">
            {formatCurrency(portfolio.lakhContract, 'Lakh')}
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums truncate">
            Paid: {formatCurrency(portfolio.lakhPaid, 'Lakh')}
          </div>
        </div>
      </div>

      {/* Filter & Add Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
            Separated Projects
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Each project has its own progress report, editable scheme table, and Excel export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter projects..."
              className="w-56 rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={() => onAddNewProject(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <Plus className="h-4 w-4" />
              <span>Add Project</span>
            </button>
          )}
        </div>
      </div>

      {/* Separated Project Cards Grid */}
      {filteredProjects.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
          <div className="text-sm font-medium text-slate-800">No matching projects found</div>
          <p className="text-xs text-slate-500 mt-1">
            Clear your search filter or add a new LGED project.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredProjects.map((project) => {
            const summary = computeSummary(project.schemes);
            return (
              <div
                key={project.id}
                className="group flex flex-col justify-between rounded-2xl bg-white border border-slate-200 hover:border-teal-600/60 hover:shadow-sm transition-all overflow-hidden"
              >
                <div
                  onClick={() => onOpenProject(project.id)}
                  className="p-5 cursor-pointer space-y-4"
                >
                  {/* Unboxed Metadata Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-500 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-semibold text-teal-700">
                          {project.code}. {project.shortName}
                        </span>
                        <span>·</span>
                        <span>{project.district}</span>
                        <span>·</span>
                        <span>{project.reportingMonth}</span>
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold text-slate-900 leading-snug group-hover:text-teal-800 transition-colors">
                        {project.fullName}
                      </h3>
                    </div>
                  </div>

                  {project.description && (
                    <p className="text-xs leading-relaxed text-slate-500 line-clamp-2">
                      {project.description}
                    </p>
                  )}

                  {/* Progress Bars */}
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-slate-600 font-medium">Physical Progress</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {summary.avgPhysicalProgress}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-teal-600 transition-all"
                          style={{ width: `${summary.avgPhysicalProgress}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-slate-600 font-medium">Financial Progress</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {summary.weightedFinancialProgress}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-slate-700 transition-all"
                          style={{ width: `${summary.weightedFinancialProgress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Key Metrics Grid */}
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <div className="text-slate-400">Contract Value</div>
                      <div className="mt-0.5 font-mono font-semibold text-slate-800 tabular-nums truncate">
                        {formatCurrency(summary.totalContractAmount, project.currencyUnit)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Amount Paid</div>
                      <div className="mt-0.5 font-mono font-semibold text-teal-700 tabular-nums truncate">
                        {formatCurrency(summary.totalAmountPaid, project.currencyUnit)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Schemes ({project.groupingLabel}-wise)</div>
                      <div className="mt-0.5 font-mono text-slate-700 tabular-nums">
                        {summary.completedCount}/{summary.totalSchemes} completed
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Updated</div>
                      <div className="mt-0.5 font-mono text-slate-700 tabular-nums">
                        {formatShortDate(project.updatedAt)}
                      </div>
                      {project.updatedByName && (
                        <div
                          className="mt-0.5 text-[10px] text-teal-700 truncate"
                          title={`Last updated by ${project.updatedByName}`}
                        >
                          by {project.updatedByName}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="flex items-center justify-between gap-2 px-5 py-3 bg-slate-50/80 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 transition-colors whitespace-nowrap"
                  >
                    <span>Open Progress Report</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>

                  <div className="flex items-center gap-1">
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditProject(project);
                        }}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-800 transition-colors"
                        title="Edit Project Details"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        exportProjectToExcel(project);
                      }}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-teal-700 transition-colors"
                      title="Export Progress Report to Excel (.xlsx)"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteProject(project);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                        title="Delete Project"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick-Add Remaining Folder Projects */}
      {!readOnly && upcomingPresets.length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Add Remaining Projects Later
              </h3>
              <p className="text-xs text-slate-500">
                Quick-create slots for the remaining LGED Khulna projects and upload their Excel sheets anytime.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {upcomingPresets.map((preset) => (
              <button
                key={preset.code}
                type="button"
                onClick={() => onAddNewProject(preset)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 hover:border-teal-600 hover:bg-teal-50/50 hover:text-teal-800 transition-colors"
              >
                <FolderPlus className="h-3.5 w-3.5 text-teal-700" />
                <span>
                  {preset.code}. {preset.shortName}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
