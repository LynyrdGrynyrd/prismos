import { current, produce, type Draft } from 'immer';
import { toast } from 'sonner';
import type { StoreApi } from 'zustand';
import { settleProject } from '@/modules/projects/model/project-lifecycle';
import { allowedStageMoves, stagesFor } from '@/modules/projects/model/stage-gate-map';
import { trackFitsVariant, type PrismProject } from '@/modules/projects/model/prism-project';
import type { AppStore } from '@/composition/store/index';
import type { DataAccessLayer } from '@/composition/data/dal';
import { DalHttpError, tryGetDAL } from '@/composition/store/dal-provider';
import { signInUrlForHere } from '@/platform/auth/sign-in-url';

const PRISM_PERSIST_DEBOUNCE_MS = 750;

let flushListenersRegistered = false;

const pendingProjectUpdates = new Map<string, PrismProject>();
let dalWriteTimer: ReturnType<typeof setTimeout> | null = null;

/** Each project as the DAL last stored it: a refused save puts it back (D-04). */
const storedProjects = new Map<string, PrismProject>();
let putBackInStore: ((project: PrismProject) => void) | null = null;

/** Note projects as the DAL stores them; the projects slice calls it after each load. */
export function rememberStoredProjects(projects: readonly PrismProject[]): void {
  for (const project of projects) storedProjects.set(project.id, project);
}

/** How a refused save puts a stored copy back in the store; the projects slice sets it. */
export function onRefusedSave(putBack: (project: PrismProject) => void): void {
  putBackInStore = putBack;
}

/** A refused save, as a card that saves its own text as it is typed hears of it. */
export interface RefusedProjectSave {
  /** The project as last stored, which the refused edits were made on. */
  before: PrismProject;
  /** On a 409, the version someone else saved. */
  theirs?: PrismProject;
  /** The HTTP status, when the DAL got an answer. */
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
 * (on a 409, the copy someone else saved) and say why. The DB-mode DAL throws a DalHttpError with
 * the HTTP `status` and, on a 409, the stored project as `current` (composition/data/dal-api.ts).
 */
function refusedSave(project: PrismProject, error: unknown): void {
  console.error('DAL write failed:', error);
  const status = error instanceof DalHttpError ? error.status : undefined;
  const theirs = error instanceof DalHttpError && error.status === 409 ? error.current : undefined;
  pendingProjectUpdates.delete(project.id);
  const before = storedProjects.get(project.id);
  const restored = theirs ?? before;
  if (restored) {
    storedProjects.set(project.id, restored);
    putBackInStore?.(restored);
  }
  if (before && keptByCards(project, { before, ...(theirs && { theirs }), ...(status !== undefined && { status }) })) return;

  const name = `“${restored?.name ?? project.name}”`;
  const undone = restored ? ', so the change was undone.' : '.';
  if (theirs) {
    toast.error(`Someone else changed ${name}, so your change was not saved. Their version is shown.`);
  } else if (status === 401) {
    // A full page load: the signed-out store goes with it.
    const signIn = signInUrlForHere();
    toast.error(`You were signed out, so ${name} was not saved${restored ? ' and the change was undone.' : '.'}`, {
      action: { label: 'Sign in', onClick: () => window.location.assign(signIn) },
    });
  } else if (status === 403) {
    toast.error(`Your role cannot change ${name}${undone}`);
  } else {
    toast.error(`${name} could not be saved${undone}`);
  }
}

/**
 * Default DAL error handler for project-related writes. Shared across all
 * slices that route persistence through this module so a failed write surfaces
 * to the user instead of being silently swallowed.
 */
export function dalWriteError(error: unknown): void {
  console.error('DAL write failed:', error);
  toast.error('Save failed — your changes may not persist.');
}

/**
 * The one way slices save data: hand the write to the DAL and report failures.
 * In localStorage mode the DAL's localStorage adapter is the only writer, so a
 * slice must never also write localStorage itself. Skips when no DAL is set
 * (unit tests that don't exercise persistence).
 */
export function persist(write: (dal: DataAccessLayer) => Promise<unknown>): void {
  const dal = tryGetDAL();
  if (!dal) return;
  write(dal).catch(dalWriteError);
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

  const dal = tryGetDAL();
  if (!dal) {
    pendingProjectUpdates.clear();
    return true;
  }

  const writes = Array.from(pendingProjectUpdates.values());
  pendingProjectUpdates.clear();

  const saved = await Promise.all(
    writes.map((project) =>
      dal.projects.update(project.id, project).then(
        () => {
          storedProjects.set(project.id, project);
          return true;
        },
        (error: unknown) => {
          refusedSave(project, error);
          return false;
        },
      ),
    ),
  );
  return saved.every(Boolean);
}

/** Drop a queued update for a project that is being deleted. */
export function cancelQueuedPrismProjectWrite(projectId: string): void {
  pendingProjectUpdates.delete(projectId);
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
