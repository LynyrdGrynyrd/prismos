/**
 * Objectives and their key results (S-04). Loads and saves through the DAL only (`persist`);
 * deleting an objective unlinks it from every project through the project write path.
 */

import { produce, type Draft } from 'immer';
import type { StateCreator } from 'zustand';
import type { Objective } from '@/modules/strategy/model';
import type { AppStore } from '@/composition/store/index';
import { getDAL } from '@/composition/store/dal-provider';
import { persist, updateProject } from '@/modules/projects/state';

export interface ObjectiveSlice {
  /** In their stored order (`sortOrder`). */
  objectives: Objective[];
  loadObjectives: () => Promise<void>;
  addObjective: (objective: Objective) => void;
  /** Edits one objective in an Immer producer and stamps `updatedAt`; a key result it removes leaves projects. */
  updateObjective: (id: string, edit: (objective: Draft<Objective>) => void) => void;
  /** Deletes it, and removes its id and its key-result ids from every project that serves it. */
  deleteObjective: (id: string) => void;
}

const bySortOrder = (a: Objective, b: Objective) => a.sortOrder - b.sortOrder;

/**
 * Removes an objective id (when given) and key-result ids from every project that holds them,
 * through the project write path; an emptied list is dropped.
 */
function unlinkProjects(
  set: Parameters<StateCreator<AppStore>>[0],
  projects: AppStore['prismProjects'],
  objectiveId: string | null,
  resultIds: ReadonlySet<string>,
): void {
  for (const project of projects) {
    const linked =
      (objectiveId !== null && project.okrIds?.includes(objectiveId)) || project.keyResultIds?.some((resultId) => resultIds.has(resultId));
    if (!linked) continue;
    updateProject(set, project.id, (draft) => {
      const okrIds = (draft.okrIds ?? []).filter((okrId) => okrId !== objectiveId);
      if (okrIds.length > 0) draft.okrIds = okrIds;
      else delete draft.okrIds;
      const keyResultIds = (draft.keyResultIds ?? []).filter((resultId) => !resultIds.has(resultId));
      if (keyResultIds.length > 0) draft.keyResultIds = keyResultIds;
      else delete draft.keyResultIds;
    });
  }
}

export const createObjectiveSlice: StateCreator<AppStore, [], [], ObjectiveSlice> = (set, get) => ({
  objectives: [],

  loadObjectives: async () => {
    try {
      set({ objectives: (await getDAL().objectives.list()).sort(bySortOrder) });
    } catch (err) {
      console.error('[objective-slice] DAL load failed.', err);
      set({ objectives: [] });
    }
  },

  addObjective: (objective) => {
    set(
      produce((state: ObjectiveSlice) => {
        state.objectives.push(objective);
        state.objectives.sort(bySortOrder);
      }),
    );
    persist((dal) => dal.objectives.create(objective));
  },

  updateObjective: (id, edit) => {
    const before = get().objectives.find((objective) => objective.id === id);
    let saved: Objective | undefined;
    set(
      produce((state: ObjectiveSlice) => {
        const objective = state.objectives.find((candidate) => candidate.id === id);
        if (!objective) return;
        edit(objective);
        objective.updatedAt = new Date().toISOString();
        state.objectives.sort(bySortOrder);
        saved = { ...objective, keyResults: objective.keyResults.map((kr) => ({ ...kr })) };
      }),
    );
    if (saved) {
      const record = saved;
      persist((dal) => dal.objectives.update(id, record));
      // A key result the edit removed leaves the projects that served it.
      const kept = new Set(record.keyResults.map((kr) => kr.id));
      const removed = new Set((before?.keyResults ?? []).map((kr) => kr.id).filter((resultId) => !kept.has(resultId)));
      if (removed.size > 0) unlinkProjects(set, get().prismProjects, null, removed);
    }
  },

  deleteObjective: (id) => {
    const deleted = get().objectives.find((objective) => objective.id === id);
    set((state) => ({ objectives: state.objectives.filter((objective) => objective.id !== id) }));
    persist((dal) => dal.objectives.delete(id));
    // Its id goes even when the store no longer holds it; its key-result ids when it does.
    unlinkProjects(set, get().prismProjects, id, new Set(deleted?.keyResults.map((kr) => kr.id) ?? []));
  },
});
