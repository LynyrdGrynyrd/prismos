'use client';

import { useStore } from '@/composition/store';
import { DalHttpError, getDAL } from '@/composition/store/dal-provider';
import { trackSave } from '@/composition/store/shared-records';
import { previousDataReplaced, type PreviousUpdate } from './previous-data';
import type { ProjectWrite } from './project-write';

/** What a save does with the one copy kept for Undo. */
export type KeptCopy =
  /** Keeps the projects these writes replace, under the name of what made them. */
  | { replacedBy: string }
  /** Uses the copy up: these writes are its Undo. */
  | 'drop'
  /** Leaves it as it is, when there is no room for another. */
  | 'leave';

/**
 * Stores several projects, all or none, each over the copy the user was shown: a 409 or a 404 when one has
 * changed since. Resolves to the copy it kept, if any. The caller reloads the store.
 */
export async function saveProjects(writes: readonly ProjectWrite[], keptCopy: KeptCopy): Promise<PreviousUpdate | null> {
  const shown = new Map(useStore.getState().prismProjects.map((project) => [project.id, project]));
  if (writes.some(({ id, base }) => (shown.get(id)?.updatedAt ?? null) !== base)) throw new DalHttpError('A project changed since it was listed', 409);
  if (keptCopy === 'leave') {
    await trackSave(getDAL().projects.saveTogether(writes));
    return null;
  }
  const undo = writes.map(({ id, project }) => ({ id, base: project?.updatedAt ?? null, project: shown.get(id) ?? null }));
  const previous = keptCopy === 'drop' ? null : { replacedBy: keptCopy.replacedBy, replacedAt: new Date().toISOString(), writes: undo };
  await trackSave(getDAL().projects.saveTogether(writes, previous));
  previousDataReplaced(previous ?? undefined);
  return previous;
}
