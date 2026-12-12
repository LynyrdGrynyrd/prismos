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
  /** Edits one objective in an Immer producer and stamps `updatedAt`. */
  updateObjective: (id: string, edit: (objective: Draft<Objective>) => void) => void;
  /** Deletes it, and removes its id from every project that serves it. */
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
    set((state) => ({ objectives: state.objectives.filter((objective) => objective.id !== id) }));
    persist((dal) => dal.objectives.delete(id));
    for (const project of get().prismProjects) {
      if (!project.okrIds?.includes(id)) continue;
      updateProject(set, project.id, (draft) => {
        const kept = (draft.okrIds ?? []).filter((okrId) => okrId !== id);
        if (kept.length > 0) draft.okrIds = kept;
        else delete draft.okrIds;
      });
    }
  },
});
