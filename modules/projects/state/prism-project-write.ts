import { current, produce, type Draft } from 'immer';
import { toast } from 'sonner';
import type { StoreApi } from 'zustand';
import { settleProject } from '@/modules/projects/model/project-lifecycle';
import { allowedStageMoves, stagesFor } from '@/modules/projects/model/stage-gate-map';
import { trackFitsVariant, type PrismProject } from '@/modules/projects/model/prism-project';
import type { AppStore } from '@/composition/store/index';
import type { DataAccessLayer } from '@/composition/data/dal';
import { DalHttpError, StorageClearedError, tryGetDAL } from '@/composition/store/dal-provider';
import { reportRefusedSave } from './shared-records';

const PRISM_PERSIST_DEBOUNCE_MS = 750;

let flushListenersRegistered = false;

const pendingProjectUpdates = new Map<string, PrismProject>();
let dalWriteTimer: ReturnType<typeof setTimeout> | null = null;

/** Each project as the DAL last stored it: a refused save puts it back (D-04). */
const storedProjects = new Map<string, PrismProject>();
let putBackInStore: ((id: string, stored: PrismProject | undefined) => void) | null = null;

/** Note projects as the DAL stores them; the projects slice calls it after each load. */
export function rememberStoredProjects(projects: readonly PrismProject[]): void {
  storedProjects.clear();
  for (const project of projects) storedProjects.set(project.id, project);
}

/** How a refused save puts a stored copy back in the store, or drops a project that is not stored; the projects slice sets it. */
export function onRefusedSave(putBack: (id: string, stored: PrismProject | undefined) => void): void {
  putBackInStore = putBack;
}

/** Drops the edits queued for a project and shows its stored copy again. Returns that copy. */
export function undoProjectEdits(projectId: string): PrismProject | undefined {
  pendingProjectUpdates.delete(projectId);
  const stored = storedProjects.get(projectId);
  if (stored) putBackInStore?.(projectId, stored);
  return stored;
}

/** A refused save, as a card that saves its own text as it is typed hears of it. */
export interface RefusedProjectSave {
  /** The project as last stored, which the refused edits were made on. */
  before: PrismProject;
  /** On a 409, the version someone else saved. */
  theirs?: PrismProject;
  /** The DAL's status: the server's, or the localStorage adapter's 409. */
  status?: number;
}

/** Given a refused save, the project field whose text the card keeps and saves again itself, or null. */
type TextKeeper = (refused: RefusedProjectSave) => keyof PrismProject | null;

const textKeepers = new Map<string, Set<TextKeeper>>();

/** Tells a card when a save of its project is refused (modules/prism/ui/use-autosave.ts). Returns how to stop. */
export function onProjectSaveRefused(projectId: string, keeper: TextKeeper): () => void {
  const keepers = textKeepers.get(projectId) ?? new Set();
  textKeepers.set(projectId, keepers.add(keeper));
  return () => keepers.delete(keeper);
}

/** Whether cards kept everything the refused save changed, so nothing was undone and no toast says so. */
function keptByCards(attempted: PrismProject, refused: RefusedProjectSave): boolean {
  const kept = new Set([...(textKeepers.get(attempted.id) ?? [])].map((keeper) => keeper(refused)));
  // Results derived on load can differ from the stored ones without an edit.
  const text = (value: unknown) => JSON.stringify(value, (key, inner: unknown) => (key === 'calculations' ? undefined : inner));
  const changed = (Object.keys(attempted) as (keyof PrismProject)[]).filter(
    (field) => field !== 'updatedAt' && text(attempted[field]) !== text(refused.before[field]),
  );
  return changed.length > 0 && changed.every((field) => kept.has(field));
}

/**
 * A project save the DAL refused: drop the edits queued on top of it, put the stored copy back
 * (on a 409, the copy someone else saved; on a 404 there is none, and the project goes) and say
 * why, unless an open card kept the text and says so itself. Once the browser's saved data is
 * gone, the screen holds the only copy, so it stays.
 */
function refusedSave(project: PrismProject, error: unknown): void {
  const { status, current: theirs } = error instanceof DalHttpError ? error : { status: undefined, current: undefined };
  const before = storedProjects.get(project.id);
  let restored: PrismProject | undefined;
  if (error instanceof StorageClearedError) {
    pendingProjectUpdates.delete(project.id);
  } else {
    if (status === 404) storedProjects.delete(project.id);
    else if (theirs) storedProjects.set(project.id, theirs);
    restored = undoProjectEdits(project.id);
    if (status === 404) putBackInStore?.(project.id, undefined);
  }
  // Nothing to try again on a deleted project: its cards go with it.
  if (before && status !== 404 && keptByCards(project, { before, ...(theirs && { theirs }), ...(status !== undefined && { status }) })) {
    console.error('DAL write failed:', error);
    return;
  }
  reportRefusedSave(error, `“${(restored ?? before ?? project).name}”`, restored ? 'undone' : 'kept');
}

/** Runs one write that stores `project`, and settles what the store shows. Resolves to whether it was stored. */
async function writeProject(project: PrismProject, write: (dal: DataAccessLayer) => Promise<unknown>): Promise<boolean> {
  const dal = tryGetDAL();
  // No DAL (unit tests that don't exercise persistence): nothing to save, nothing failed.
  if (!dal) return true;
  try {
    await write(dal);
    storedProjects.set(project.id, project);
    return true;
  } catch (error) {
    refusedSave(project, error);
    return false;
  }
}

/** Stores a new project; the caller adds it to the store once this resolves true. */
export function saveNewProject(project: PrismProject): Promise<boolean> {
  return writeProject(project, (dal) => dal.projects.create(project));
}

/**
 * Stores a project now, by a write that stores more with it (a gate decision's review). The write
 * carries the whole project, so the edits queued for it go along.
 */
export function saveProjectNow(project: PrismProject, write: (dal: DataAccessLayer) => Promise<unknown>): Promise<boolean> {
  pendingProjectUpdates.delete(project.id);
  return writeProject(project, write);
}

/** Deletes a project the store no longer shows. A refused delete puts it back; resolves to whether it is gone. */
export async function deleteStoredProject(project: PrismProject): Promise<boolean> {
  pendingProjectUpdates.delete(project.id);
  const dal = tryGetDAL();
  if (!dal) return true;
  try {
    await dal.projects.delete(project.id);
    storedProjects.delete(project.id);
    return true;
  } catch (error) {
    putBackInStore?.(project.id, storedProjects.get(project.id) ?? project);
    reportRefusedSave(error, `“${project.name}”`, 'back');
    return false;
  }
}

/**
 * Change one stored project from inside a slice's Immer producer: apply `edit`,
 * then settle the project (stage moves gate, financials re-derived, updatedAt
 * stamped; see modules/projects/model/project-lifecycle.ts). Returns the project to save, or
 * undefined when it is missing, the edit changed nothing, it puts the project on a track its
 * process variant does not serve (`trackFitsVariant`), it leaves the project in a stage its
 * process variant does not have, or it moves the stage where only a gate decision may
 * (`allowedStageMoves`, G-04); a recorded decision passes `viaGateDecision`, and the gate it
 * sets stands.
 */
export function editProject(
  state: AppStore,
  projectId: string,
  edit: (project: Draft<PrismProject>) => void,
  { viaGateDecision = false }: { viaGateDecision?: boolean } = {},
): PrismProject | undefined {
  const index = state.prismProjects.findIndex((candidate) => candidate.id === projectId);
  if (index === -1) {
    console.error(`[prism-project-write] project ${projectId} not found`);
    return undefined;
  }

  const before = current(state.prismProjects[index]!);
  // The block body drops whatever `edit` returns: Immer rejects a producer that returns a value.
  const edited = produce(before, (draft) => { edit(draft); });
  if (edited === before) return undefined;
  if (!trackFitsVariant(edited)) {
    console.error(`[prism-project-write] project ${projectId}: the ${edited.trackType} track does not run on the ${edited.processVariant} process`);
    toast.error('AI-adoption projects, and only they, run on the RAPID process.');
    return undefined;
  }
  if (!stagesFor(edited.processVariant).includes(edited.stage)) {
    console.error(`[prism-project-write] project ${projectId}: the ${edited.processVariant} process has no ${edited.stage} stage`);
    toast.error('That process variant has no stage for this project.');
    return undefined;
  }
  if (!viaGateDecision && !allowedStageMoves(before).includes(edited.stage)) {
    console.error(`[prism-project-write] project ${projectId}: moving from ${before.stage} to ${edited.stage} takes a gate decision`);
    toast.error('Moving to that stage takes a gate decision.');
    return undefined;
  }

  const settled = settleProject(edited, before, new Date().toISOString(), { gateEdited: viaGateDecision });
  state.prismProjects[index] = settled;
  return settled;
}

/** Change one stored project (see `editProject`) and queue its save. */
export function updateProject(
  set: StoreApi<AppStore>['setState'],
  projectId: string,
  edit: (project: Draft<PrismProject>, state: AppStore) => void,
): void {
  let saved: PrismProject | undefined;
  set(
    produce((state: AppStore) => {
      saved = editProject(state, projectId, (project) => edit(project, state));
    }),
  );
  persistPrismProjectUpdate(saved);
}

/** Queue the save of a project `editProject` returned; undefined (nothing changed) saves nothing. */
export function persistPrismProjectUpdate(updated: PrismProject | undefined): void {
  if (!updated) return;
  pendingProjectUpdates.set(updated.id, updated);
  ensureFlushListenersRegistered();

  if (dalWriteTimer) {
    clearTimeout(dalWriteTimer);
  }

  dalWriteTimer = setTimeout(flushQueuedPrismProjectWrites, PRISM_PERSIST_DEBOUNCE_MS);
}

/** Save the queued projects now. Resolves true when every save went through. */
export async function flushQueuedPrismProjectWrites(): Promise<boolean> {
  if (dalWriteTimer) {
    clearTimeout(dalWriteTimer);
    dalWriteTimer = null;
  }

  if (pendingProjectUpdates.size === 0) return true;

  const writes = Array.from(pendingProjectUpdates.values());
  pendingProjectUpdates.clear();

  const saved = await Promise.all(writes.map((project) => writeProject(project, (dal) => dal.projects.update(project.id, project))));
  return saved.every(Boolean);
}

export function resetPrismProjectWriteQueueForTests(): void {
  if (dalWriteTimer) {
    clearTimeout(dalWriteTimer);
    dalWriteTimer = null;
  }

  pendingProjectUpdates.clear();
  storedProjects.clear();
}

function handleVisibilityFlush(): void {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    flushQueuedPrismProjectWrites();
  }
}

function ensureFlushListenersRegistered(): void {
  if (flushListenersRegistered || typeof window === 'undefined') return;

  window.addEventListener('pagehide', flushQueuedPrismProjectWrites);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityFlush);
  }

  flushListenersRegistered = true;
}
