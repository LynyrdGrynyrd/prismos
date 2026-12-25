/**
 * Objectives and their key results. Loads and saves through the DAL only
 * (composition/store/shared-records.ts);
 * deleting an objective unlinks it from every project through the project write path.
 */

import { produce, type Draft } from 'immer';
import type { StateCreator } from 'zustand';
import type { Objective } from '@/modules/strategy/model';
import type { AppStore } from '@/composition/store/index';
import { loadShared, recordWriter, withStored } from '@/composition/store/shared-records';
import { updateProject } from '@/modules/projects/state';

export interface ObjectiveSlice {
  /** In their stored order (`sortOrder`). */
  objectives: Objective[];
  loadObjectives: () => Promise<void>;
  /** Resolves to whether it was saved; so do the actions below. */
  addObjective: (objective: Objective) => Promise<boolean>;
  /** Edits one objective in an Immer producer and stamps `updatedAt`; a key result it removes leaves projects. */
  updateObjective: (id: string, edit: (objective: Draft<Objective>) => void) => Promise<boolean>;
  /** Deletes it, and removes its id and its key-result ids from every project that serves it. */
  deleteObjective: (id: string) => Promise<boolean>;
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

export const createObjectiveSlice: StateCreator<AppStore, [], [], ObjectiveSlice> = (set, get) => {
  const writer = recordWriter<Objective>({
    name: (objective) => `“${objective.title}”`,
    putBack: (id, stored) => set((state) => ({ objectives: withStored(state.objectives, id, stored).sort(bySortOrder) })),
    reload: () => get().loadObjectives(),
  });

  return {
    objectives: [],

    loadObjectives: () =>
      loadShared(set, 'objectives', (dal) => dal.objectives.list(), (objectives) => {
        writer.remember(objectives);
        return { objectives: objectives.toSorted(bySortOrder) };
      }),

    addObjective: (objective) => {
      set((state) => ({ objectives: [...state.objectives, objective].sort(bySortOrder) }));
      return writer.save(objective, (dal) => dal.objectives.create(objective));
    },

    updateObjective: async (id, edit) => {
      const before = get().objectives.find((objective) => objective.id === id);
      if (!before) return false;
      const objective = produce(before, (draft) => {
        edit(draft);
        draft.updatedAt = new Date().toISOString();
      });
      set((state) => ({ objectives: withStored(state.objectives, id, objective).sort(bySortOrder) }));
      if (!(await writer.save(objective, (dal) => dal.objectives.update(id, objective)))) return false;
      // A key result the edit removed leaves the projects that served it, once the objective is stored without it.
      const kept = new Set(objective.keyResults.map((kr) => kr.id));
      const removed = new Set(before.keyResults.map((kr) => kr.id).filter((resultId) => !kept.has(resultId)));
      if (removed.size > 0) unlinkProjects(set, get().prismProjects, null, removed);
      return true;
    },

    deleteObjective: async (id) => {
      const deleted = get().objectives.find((objective) => objective.id === id);
      set((state) => ({ objectives: state.objectives.filter((objective) => objective.id !== id) }));
      if (deleted && !(await writer.remove(deleted, (dal) => dal.objectives.delete(id)))) return false;
      // Its id goes even when the store no longer holds it; its key-result ids when it does.
      unlinkProjects(set, get().prismProjects, id, new Set(deleted?.keyResults.map((kr) => kr.id) ?? []));
      return true;
    },
  };
};
