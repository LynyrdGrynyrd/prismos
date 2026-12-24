/**
 * Ideas, before one is promoted to a project or declined. Loads and saves through the DAL only
 * (composition/store/shared-records.ts).
 */

import type { StateCreator } from 'zustand';
import type { AppStore } from '@/composition/store/index';
import { loadShared, recordWriter, withStored } from '@/composition/store/shared-records';
import type { IdeaModel } from '@/modules/ideas/model';
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { applyPatch, type Patch } from '@/shared/lib/patch';

export interface IdeaSlice {
  prismIdeas: IdeaModel[];
  loadIdeas: () => Promise<void>;
  /** Resolves to whether it was saved; so do the actions below. */
  addPrismIdea: (idea: IdeaModel) => Promise<boolean>;
  updatePrismIdea: (id: string, patch: Patch<IdeaModel>) => Promise<boolean>;
  deletePrismIdea: (id: string) => Promise<boolean>;
}

export const createIdeaSlice: StateCreator<AppStore, [], [], IdeaSlice> = (set, get) => {
  const writer = recordWriter<IdeaModel>({
    name: (idea) => `“${idea.title}”`,
    putBack: (id, stored) => set((state) => ({ prismIdeas: withStored(state.prismIdeas, id, stored) })),
    // The projects too: an idea someone else has just promoted names one this page has not seen. A
    // project edit still queued goes first, as the load notes newer versions and would let it overwrite one.
    reload: async () => {
      await flushQueuedPrismProjectWrites();
      await get().loadPrismData();
    },
  });

  return {
    prismIdeas: [],

    loadIdeas: () =>
      loadShared(set, 'ideas', (dal) => dal.ideas.list(), (prismIdeas) => {
        writer.remember(prismIdeas);
        return { prismIdeas };
      }),

    addPrismIdea: (idea) => {
      set((state) => ({ prismIdeas: [...state.prismIdeas, idea] }));
      return writer.save(idea, (dal) => dal.ideas.create(idea));
    },

    updatePrismIdea: async (id, patch) => {
      const existing = get().prismIdeas.find((idea) => idea.id === id);
      if (!existing) {
        console.error(`[idea-slice] updatePrismIdea: idea ${id} not found`);
        return false;
      }
      const idea = applyPatch({ ...existing, updatedAt: new Date().toISOString() }, patch);
      set((state) => ({ prismIdeas: withStored(state.prismIdeas, id, idea) }));
      return writer.save(idea, (dal) => dal.ideas.update(id, idea));
    },

    deletePrismIdea: async (id) => {
      const idea = get().prismIdeas.find((i) => i.id === id);
      if (!idea) return false;
      set((state) => ({ prismIdeas: state.prismIdeas.filter((i) => i.id !== id) }));
      return writer.remove(idea, (dal) => dal.ideas.delete(id));
    },
  };
};
