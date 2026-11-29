import { INITIAL_PROJECTS } from '../data/initialProjects';
import { Project } from '../types';
import {
  DEFAULT_SHEET_ID,
  deleteProject,
  readProjects,
  seedProjects,
  writeProject,
} from './sheetsBridge';

/**
 * The Google Sheet is the database.
 *
 * The sheet that is used is resolved in this order:
 *   1. the sheet connected on this device (localStorage)
 *   2. the sheet configured at build time through `VITE_SHEET_ID`
 */
export function resolveSheetId(): string | null {
  return DEFAULT_SHEET_ID || null;
}

/**
 * Loads every project from the Google Sheet through the Apps Script bridge.
 * No sign-in is required - the script runs as the owner of the sheet.
 *
 * `initialized` is false when the sheet does not have an index tab yet, which
 * means it has never been filled by this app.
 */
export async function loadSheetProjects(): Promise<{
  projects: Project[];
  initialized: boolean;
}> {
  const data = await readProjects();
  return { projects: data.projects ?? [], initialized: Boolean(data.initialized) };
}

/** Writes one project (and its scheme rows) back to the Google Sheet. */
export async function writeProjectToSheet(
  project: Project,
  editorName?: string
): Promise<void> {
  await writeProject(project, editorName);
}

/** Removes one project from the Google Sheet. */
export async function deleteProjectFromSheet(projectId: string): Promise<void> {
  await deleteProject(projectId);
}

/** Replaces the whole sheet content - used by first run, "Reset" and restore. */
export async function seedSheetWithProjects(projects: Project[]): Promise<void> {
  await seedProjects(projects);
}

export { INITIAL_PROJECTS };

