/**
 * PrismOS Prism Project Slice — manages projects, ideas and the portfolio container.
 *
 * Persistence goes through the DAL only (prism-project-write.ts for projects, shared-records.ts for ideas).
 * In localStorage mode the DAL's localStorage adapter is the single writer.
 *
 * A first visit's demo data is seeded before the first load, by composition/demo/seed.ts.
 *
 * @see modules/projects/model/prism-project.ts
 */

import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { capProjectName, type PrismProject } from '@/modules/projects/model/prism-project';
import { deriveFinancials } from '@/modules/projects/model/project-lifecycle';
import type { IdeaModel } from '@/modules/ideas/model';
import type { Portfolio } from '@/modules/portfolio/model';
import type { AppStore } from '@/composition/store/index';
import { applyPatch } from '@/shared/lib/patch';
import type { Patch } from '@/shared/lib/patch';
import { deleteStoredProject, flushQueuedPrismProjectWrites, onRefusedSave, rememberStoredProjects, saveNewProject, saveOnPageClose, updateProject } from './prism-project-write';
import { loadShared, recordWriter, withStored } from './shared-records';

function withDerivedFinancials(project: PrismProject): PrismProject {
  return { ...project, financials: deriveFinancials(project) };
}

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PrismProjectSlice {
  /** PrismOS projects (authoritative model). */
  prismProjects: PrismProject[];
  /** Ideas pipeline for PrismOS. */
  prismIdeas: IdeaModel[];
  /** Active portfolio container (settings live in portfolioSettings slice). */
  prismPortfolio: Portfolio | null;

  /** Load prismProjects, prismIdeas and prismPortfolio through the DAL, and the portfolio settings from that record. */
  loadPrismData: () => Promise<void>;

  /** Add a new PrismProject once it is stored. Recalculates financials first. Resolves to whether it was saved; so do the actions below. */
  addPrismProject: (project: PrismProject) => Promise<boolean>;

  /** Update a PrismProject by ID (partial patch). Recalculates financials if any financial field changed. */
  updatePrismProject: (id: string, patch: Patch<PrismProject>) => void;

  /** Delete a PrismProject by ID. */
  deletePrismProject: (id: string) => Promise<boolean>;

  /** Add an idea to the ideas pipeline. */
  addPrismIdea: (idea: IdeaModel) => Promise<boolean>;

  /** Update an idea by ID. */
  updatePrismIdea: (id: string, patch: Patch<IdeaModel>) => Promise<boolean>;

  /** Delete an idea by ID. */
  deletePrismIdea: (id: string) => Promise<boolean>;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismProjectSlice: StateCreator<AppStore, [], [], PrismProjectSlice> = (set, get) => {
  const ideas = recordWriter<IdeaModel>({
    name: (idea) => `“${idea.title}”`,
    putBack: (id, stored) => set((state) => ({ prismIdeas: withStored(state.prismIdeas, id, stored) })),
    // A project edit still queued goes first: the load notes newer versions, and would let it overwrite one.
    reload: async () => {
      await flushQueuedPrismProjectWrites();
      await get().loadPrismData();
    },
  });

  return {
    prismProjects: [],
    prismIdeas: [],
    prismPortfolio: null,

    loadPrismData: async () => {
      // A refused save puts back the stored copy this load notes.
      onRefusedSave((id, stored) =>
        set((state) => ({ prismProjects: withStored(state.prismProjects, id, stored && withDerivedFinancials(stored)) })),
      );
      saveOnPageClose();

      // Each part is its own read: a failed list must not reset the settings to defaults.
      await Promise.all([
        loadShared(set, 'projects', (dal) => dal.projects.list(), (projects) => {
          // Stored derived values (PV, ECV, PI...) can be stale; the formulas are the source of truth.
          const prismProjects = projects.map(withDerivedFinancials);
          rememberStoredProjects(prismProjects);
          return { prismProjects };
        }),
        loadShared(set, 'ideas', (dal) => dal.ideas.list(), (prismIdeas) => {
          ideas.remember(prismIdeas);
          return { prismIdeas };
        }),
        get().loadPortfolio(),
      ]);
    },

    addPrismProject: async (project) => {
      const withCalcs = withDerivedFinancials({ ...project, name: capProjectName(project.name) });
      // Shown once it is stored: a first project changes the page around the form that adds it, and
      // a refused one must find that form as it was.
      if (!(await saveNewProject(withCalcs))) return false;
      set((state) => ({ prismProjects: [...state.prismProjects, withCalcs] }));
      return true;
    },

    updatePrismProject: (id, patch) =>
      updateProject(set, id, (project) => {
        applyPatch(project, patch);
      }),

    deletePrismProject: async (id) => {
      const project = get().prismProjects.find((p) => p.id === id);
      if (!project) return false;
      set((state) => ({ prismProjects: state.prismProjects.filter((p) => p.id !== id) }));
      const deleted = await deleteStoredProject(project);
      if (deleted) toast.success('Project deleted');
      return deleted;
    },

    addPrismIdea: (idea) => {
      set((state) => ({ prismIdeas: [...state.prismIdeas, idea] }));
      return ideas.save(idea, (dal) => dal.ideas.create(idea));
    },

    updatePrismIdea: async (id, patch) => {
      const existing = get().prismIdeas.find((idea) => idea.id === id);
      if (!existing) {
        console.error(`[prism-project-slice] updatePrismIdea: idea ${id} not found`);
        return false;
      }
      const idea = applyPatch({ ...existing, updatedAt: new Date().toISOString() }, patch);
      set((state) => ({ prismIdeas: withStored(state.prismIdeas, id, idea) }));
      return ideas.save(idea, (dal) => dal.ideas.update(id, idea));
    },

    deletePrismIdea: async (id) => {
      const idea = get().prismIdeas.find((i) => i.id === id);
      if (!idea) return false;
      set((state) => ({ prismIdeas: state.prismIdeas.filter((i) => i.id !== id) }));
      return ideas.remove(idea, (dal) => dal.ideas.delete(id));
    },
  };
};
