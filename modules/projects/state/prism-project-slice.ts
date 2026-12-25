/**
 * Projects. Persistence goes through the DAL only (prism-project-write.ts).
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
import type { AppStore } from '@/composition/store/index';
import { loadShared, withStored } from '@/composition/store/shared-records';
import { applyPatch } from '@/shared/lib/patch';
import type { Patch } from '@/shared/lib/patch';
import { deleteStoredProject, onRefusedSave, rememberStoredProjects, saveNewProject, saveOnPageClose, updateProject } from './prism-project-write';

function withDerivedFinancials(project: PrismProject): PrismProject {
  return { ...project, financials: deriveFinancials(project) };
}

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PrismProjectSlice {
  /** PrismOS projects (authoritative model). */
  prismProjects: PrismProject[];

  /** Load the projects, the ideas and the portfolio with its settings through the DAL. */
  loadPrismData: () => Promise<void>;

  /** Add a new PrismProject once it is stored. Recalculates financials first. Resolves to whether it was saved; so do the actions below. */
  addPrismProject: (project: PrismProject) => Promise<boolean>;

  /** Update a PrismProject by ID (partial patch). Recalculates financials if any financial field changed. */
  updatePrismProject: (id: string, patch: Patch<PrismProject>) => void;

  /** Delete a PrismProject by ID. */
  deletePrismProject: (id: string) => Promise<boolean>;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismProjectSlice: StateCreator<AppStore, [], [], PrismProjectSlice> = (set, get) => {
  return {
    prismProjects: [],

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
        get().loadIdeas(),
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
  };
};
