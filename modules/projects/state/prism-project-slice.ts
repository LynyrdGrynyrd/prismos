/**
 * PrismOS Prism Project Slice — manages projects, ideas and the portfolio container.
 *
 * Persistence goes through the DAL only (see `persist` in prism-project-write.ts).
 * In localStorage mode the DAL's localStorage adapter is the single writer.
 *
 * A first visit's demo data is seeded before the first load, by composition/demo/seed.ts.
 *
 * @see modules/projects/model/prism-project.ts
 */

import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { capProjectName, type PrismProject } from '@/modules/projects/model/prism-project';
import { deriveFinancials } from '@/modules/projects/model/project-lifecycle';
import type { IdeaModel } from '@/modules/ideas/model';
import { DEFAULT_PORTFOLIO_SETTINGS, type Portfolio } from '@/modules/portfolio/model';
import type { AppStore } from '@/composition/store/index';
import { getDAL } from '@/composition/store/dal-provider';
import { applyPatch } from '@/shared/lib/patch';
import type { Patch } from '@/shared/lib/patch';
import { cancelQueuedPrismProjectWrite, onRefusedSave, persist, rememberStoredProjects, updateProject } from './prism-project-write';

function withDerivedFinancials(project: PrismProject): PrismProject {
  return { ...project, financials: deriveFinancials(project) };
}

// Module-level deduplication guard for loadPrismData
let _loadPromise: Promise<void> | null = null;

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

  /** Add a new PrismProject. Recalculates financials before storing. */
  addPrismProject: (project: PrismProject) => void;

  /** Update a PrismProject by ID (partial patch). Recalculates financials if any financial field changed. */
  updatePrismProject: (id: string, patch: Patch<PrismProject>) => void;

  /** Delete a PrismProject by ID. */
  deletePrismProject: (id: string) => void;

  /** Add an idea to the ideas pipeline. */
  addPrismIdea: (idea: IdeaModel) => void;

  /** Update an idea by ID. */
  updatePrismIdea: (id: string, patch: Patch<IdeaModel>) => void;

  /** Delete an idea by ID. */
  deletePrismIdea: (id: string) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismProjectSlice: StateCreator<AppStore, [], [], PrismProjectSlice> = (set) => ({
  prismProjects: [],
  prismIdeas: [],
  prismPortfolio: null,

  loadPrismData: () => {
    if (_loadPromise) return _loadPromise;

    // A refused save puts back the stored copy this load notes (D-04).
    onRefusedSave((stored) =>
      set(
        produce((state: PrismProjectSlice) => {
          const index = state.prismProjects.findIndex((project) => project.id === stored.id);
          if (index !== -1) state.prismProjects[index] = withDerivedFinancials(stored);
        }),
      ),
    );

    _loadPromise = (async () => {
      const dal = getDAL();
      const portfolioRead = dal.portfolio.get();

      try {
        const [prismProjects, prismIdeas, prismPortfolio] = await Promise.all([
          dal.projects.list(),
          dal.ideas.list(),
          portfolioRead,
        ]);

        // Stored derived values (PV, ECV, PI...) can be stale; the formulas are the source of truth.
        const derived = prismProjects.map(withDerivedFinancials);
        rememberStoredProjects(derived);
        set({
          prismProjects: derived,
          prismIdeas,
          prismPortfolio,
          portfolioSettings: prismPortfolio?.settings ?? DEFAULT_PORTFOLIO_SETTINGS,
        });
      } catch (err) {
        console.error('[prism-project-slice] DAL load failed.', err);
        toast.error('Failed to load saved data.');
        // The portfolio keeps its own read: a failed list must not reset the settings to defaults,
        // which the next settings save would write over the stored record.
        const prismPortfolio = await portfolioRead.catch(() => null);
        set({
          prismProjects: [],
          prismIdeas: [],
          prismPortfolio,
          portfolioSettings: prismPortfolio?.settings ?? DEFAULT_PORTFOLIO_SETTINGS,
        });
      }
    })().finally(() => {
      _loadPromise = null;
    });

    return _loadPromise;
  },

  addPrismProject: (project) => {
    const withCalcs = withDerivedFinancials({ ...project, name: capProjectName(project.name) });
    set(
      produce((state: PrismProjectSlice) => {
        state.prismProjects.push(withCalcs);
      }),
    );
    persist(async (dal) => {
      await dal.projects.create(withCalcs);
      rememberStoredProjects([withCalcs]);
    });
  },

  updatePrismProject: (id, patch) =>
    updateProject(set, id, (project) => {
      applyPatch(project, patch);
    }),

  deletePrismProject: (id) => {
    set(
      produce((state: PrismProjectSlice) => {
        state.prismProjects = state.prismProjects.filter((p) => p.id !== id);
      }),
    );
    cancelQueuedPrismProjectWrite(id);
    persist((dal) => dal.projects.delete(id));
    toast.success('Project deleted');
  },

  addPrismIdea: (idea) => {
    set(
      produce((state: PrismProjectSlice) => {
        state.prismIdeas.push(idea);
      }),
    );
    persist((dal) => dal.ideas.create(idea));
  },

  updatePrismIdea: (id, patch) => {
    let updatedIdea: IdeaModel | undefined;
    set(
      produce((state: PrismProjectSlice) => {
        const idx = state.prismIdeas.findIndex((i) => i.id === id);
        const existing = state.prismIdeas[idx];
        if (!existing) {
          console.error(`[prism-project-slice] updatePrismIdea: idea ${id} not found`);
          return;
        }
        const merged = applyPatch({ ...existing, updatedAt: new Date().toISOString() }, patch);
        state.prismIdeas[idx] = merged;
        updatedIdea = merged;
      }),
    );
    if (updatedIdea) {
      const idea = updatedIdea;
      persist((dal) => dal.ideas.update(id, idea));
    }
  },

  deletePrismIdea: (id) => {
    set(
      produce((state: PrismProjectSlice) => {
        state.prismIdeas = state.prismIdeas.filter((i) => i.id !== id);
      }),
    );
    persist((dal) => dal.ideas.delete(id));
  },
});
