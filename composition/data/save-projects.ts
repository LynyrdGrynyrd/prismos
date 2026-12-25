'use client';

import { useStore } from '@/composition/store';
import { DalHttpError, getDAL } from '@/composition/store/dal-provider';
import { trackSave } from '@/composition/store/shared-records';
import { previousDataReplaced, type PreviousUpdate } from './previous-data';
import type { ProjectWrite } from './project-write';

/**
 * Stores several projects, all or none, each over the copy the user was shown: a 409 or a 404 when one has
 * changed since. With `changedBy` it keeps the copies they replace for Undo, and resolves to them;
 * null is that Undo, which uses the kept copy up; undefined leaves the kept copy as it is, when there
 * is no room for another. The caller reloads the store.
 */
export async function saveProjects(writes: readonly ProjectWrite[], changedBy: string | null | undefined): Promise<PreviousUpdate | null> {
  const shown = new Map(useStore.getState().prismProjects.map((project) => [project.id, project]));
  if (writes.some(({ id, base }) => (shown.get(id)?.updatedAt ?? null) !== base)) throw new DalHttpError('A project changed since it was listed', 409);
  const undo = writes.map(({ id, project }) => ({ id, base: project?.updatedAt ?? null, project: shown.get(id) ?? null }));
  const previous = changedBy ? { replacedBy: changedBy, replacedAt: new Date().toISOString(), writes: undo } : null;
  await trackSave(getDAL().projects.saveTogether(writes, changedBy === undefined ? undefined : previous));
  if (changedBy !== undefined) previousDataReplaced(previous ?? undefined);
  return previous;
}
