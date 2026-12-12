/**
 * Objectives and their key results (S-04). Loads and saves through the DAL only (`persist`);
 * deleting an objective unlinks it from every project through the project write path.
 */

import { produce, type Draft } from 'immer';
import type { StateCreator } from 'zustand';
import { servesObjective, type Objective } from '@/modules/strategy/model';
import type { AppStore } from '@/composition/store/index';
import { getDAL } from '@/composition/store/dal-provider';
import { persist, updateProject } from '@/modules/projects/state';

export interface ObjectiveSlice {
  /** In their stored order (`sortOrder`). */
  objectives: Objective[];
  loadObjectives: () => Promise<void>;
  addObjective: (objective: Objective) => void;
  /** Edits one objective in an Immer producer and stamps `updatedAt`. */
  updateObjective: (id: string, edit: (objective: Draft<Objective>) => void) => void;
  /** Deletes it, and removes its id and its key-result ids from every project that serves it. */
  deleteObjective: (id: string) => void;
}

const bySortOrder = (a: Objective, b: Objective) => a.sortOrder - b.sortOrder;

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
    }
  },

  deleteObjective: (id) => {
    const deleted = get().objectives.find((objective) => objective.id === id);
    set((state) => ({ objectives: state.objectives.filter((objective) => objective.id !== id) }));
    persist((dal) => dal.objectives.delete(id));
    if (!deleted) return;
    const resultIds = new Set(deleted.keyResults.map((kr) => kr.id));
    for (const project of get().prismProjects) {
      if (!servesObjective(project, deleted)) continue;
      updateProject(set, project.id, (draft) => {
        const okrIds = (draft.okrIds ?? []).filter((okrId) => okrId !== id);
        if (okrIds.length > 0) draft.okrIds = okrIds;
        else delete draft.okrIds;
        const keyResultIds = (draft.keyResultIds ?? []).filter((resultId) => !resultIds.has(resultId));
        if (keyResultIds.length > 0) draft.keyResultIds = keyResultIds;
        else delete draft.keyResultIds;
      });
    }
  },
});
