import { current, isDraft } from 'immer';
import { toast } from 'sonner';
import type { PrismProject } from '@/types/prism-project';
import type { AppStore } from './index';
import { saveProjectsToStorage } from './prism-storage';
import { tryGetDAL } from './dal-provider';

const PRISM_PERSIST_DEBOUNCE_MS = 750;

let pendingProjectsSnapshot: PrismProject[] | null = null;
let lastFlushedProjectsSnapshot: PrismProject[] | null = null;
let storageWriteTimer: ReturnType<typeof setTimeout> | null = null;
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
  queueProjectsStorageWrite(snapshotValue(state.prismProjects));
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
  flushProjectsStorageWrite();
  flushProjectDALWrites();
}

export function resetPrismProjectWriteQueueForTests(): void {
  if (storageWriteTimer) {
    clearTimeout(storageWriteTimer);
    storageWriteTimer = null;
  }
  if (dalWriteTimer) {
    clearTimeout(dalWriteTimer);
    dalWriteTimer = null;
  }

  pendingProjectsSnapshot = null;
  lastFlushedProjectsSnapshot = null;
  pendingProjectUpdates.clear();
}

function queueProjectsStorageWrite(projects: PrismProject[]): void {
  if (projects === lastFlushedProjectsSnapshot) {
    return;
  }

  pendingProjectsSnapshot = projects;
  ensureFlushListenersRegistered();

  if (storageWriteTimer) {
    clearTimeout(storageWriteTimer);
  }

  storageWriteTimer = setTimeout(flushProjectsStorageWrite, PRISM_PERSIST_DEBOUNCE_MS);
}

function flushProjectsStorageWrite(): void {
  if (storageWriteTimer) {
    clearTimeout(storageWriteTimer);
    storageWriteTimer = null;
  }

  if (!pendingProjectsSnapshot) return;

  saveProjectsToStorage(pendingProjectsSnapshot);
  lastFlushedProjectsSnapshot = pendingProjectsSnapshot;
  pendingProjectsSnapshot = null;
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
