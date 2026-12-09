import { current, isDraft } from 'immer';
import { toast } from 'sonner';
import type { PrismProject } from '@/types/prism-project';
import type { AppStore } from './index';
import type { DataAccessLayer } from '@/lib/dal';
import { tryGetDAL } from './dal-provider';

const PRISM_PERSIST_DEBOUNCE_MS = 750;

let flushListenersRegistered = false;

const pendingProjectUpdates = new Map<string, {
  project: PrismProject;
  onError: (error: unknown) => void;
}>();
let dalWriteTimer: ReturnType<typeof setTimeout> | null = null;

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

export function finalizePrismProjectUpdate(
  state: AppStore,
  projectId: string,
  missingMessage?: string,
): PrismProject | undefined {
  const project = state.prismProjects.find((candidate) => candidate.id === projectId);
  if (!project) {
    if (missingMessage) {
      console.error(missingMessage);
    }
    return undefined;
  }

  project.updatedAt = new Date().toISOString();
  return snapshotValue(project);
}

export function persistPrismProjectUpdate(
  projectId: string,
  updated: PrismProject | undefined,
  onError: (error: unknown) => void,
): void {
  if (updated) {
    queueProjectDALWrite(projectId, updated, onError);
  }
}

export function flushQueuedPrismProjectWrites(): void {
  flushProjectDALWrites();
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
}

function queueProjectDALWrite(
  projectId: string,
  updated: PrismProject,
  onError: (error: unknown) => void,
): void {
  pendingProjectUpdates.set(projectId, { project: updated, onError });
  ensureFlushListenersRegistered();

  if (dalWriteTimer) {
    clearTimeout(dalWriteTimer);
  }

  dalWriteTimer = setTimeout(flushProjectDALWrites, PRISM_PERSIST_DEBOUNCE_MS);
}

function flushProjectDALWrites(): void {
  if (dalWriteTimer) {
    clearTimeout(dalWriteTimer);
    dalWriteTimer = null;
  }

  if (pendingProjectUpdates.size === 0) return;

  const dal = tryGetDAL();
  if (!dal) {
    pendingProjectUpdates.clear();
    return;
  }

  const writes = Array.from(pendingProjectUpdates.entries());
  pendingProjectUpdates.clear();

  void Promise.all(
    writes.map(([projectId, { project, onError }]) =>
      dal.projects.update(projectId, project).catch(onError),
    ),
  );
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

function snapshotValue<T>(value: T): T {
  if (isDraft(value)) {
    return current(value);
  }

  return structuredClone(value);
}
