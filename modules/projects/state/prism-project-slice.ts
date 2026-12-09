/**
 * PrismOS Prism Project Slice — manages projects, ideas and the portfolio container.
 *
 * Persistence goes through the DAL only (see `persist` in prism-project-write.ts).
 * In localStorage mode the DAL's localStorage adapter is the single writer.
 *
 * Demo data is seeded once, the first time the app loads, and a settings flag
 * records that it happened. Clearing the portfolio later does not bring it back.
 * The caller passes the data to seed (StoreProvider passes the first demo set).
 *
 * @see modules/projects/model/prism-project.ts
 * @see composition/demo/demo-sets.ts
 */

import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { calculateAllFinancials } from '@/modules/financials/model';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { IdeaModel } from '@/modules/ideas/model';
import type { Portfolio } from '@/modules/portfolio/model';
import type { AppStore } from '@/composition/store/index';
import { getDAL, isDbModeEnabled } from '@/composition/store/dal-provider';
import { applyPatch } from '@/shared/lib/patch';
import type { Patch } from '@/shared/lib/patch';
import { cancelQueuedPrismProjectWrite, persist, updateProject } from './prism-project-write';

function withDerivedFinancials(project: PrismProject): PrismProject {
  return { ...project, financials: calculateAllFinancials(project.financials, project.gateNumber) };
}

// Module-level deduplication guard for loadPrismData
let _loadPromise: Promise<void> | null = null;

/** Settings key recording that demo data has been seeded once. */
export const DEMO_SEEDED_SETTING = 'prismos-demo-seeded';

/** The records a first visit stores. */
export interface FirstLoadData {
  projects: PrismProject[];
  ideas: IdeaModel[];
  portfolio: Portfolio;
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

  /**
   * Load prismProjects, prismIdeas, and prismPortfolio through the DAL.
   * Seeds `firstLoad` on the very first load only.
   */
  loadPrismData: (firstLoad?: FirstLoadData) => Promise<void>;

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

  /** Update the portfolio container metadata. */
  updatePrismPortfolio: (patch: Partial<Portfolio>) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismProjectSlice: StateCreator<AppStore, [], [], PrismProjectSlice> = (set) => ({
  prismProjects: [],
  prismIdeas: [],
  prismPortfolio: null,

  loadPrismData: (firstLoad) => {
    if (_loadPromise) return _loadPromise;

    _loadPromise = (async () => {
      const dal = getDAL();

      try {
        const [prismProjects, prismIdeas, prismPortfolio, seeded] = await Promise.all([
          dal.projects.list(),
          dal.ideas.list(),
          dal.portfolio.get(),
          // DB mode is a shared database: demo data goes in only through `npm run db:seed`.
          isDbModeEnabled() ? true : dal.settings.get(DEMO_SEEDED_SETTING),
        ]);

        if (!seeded && firstLoad) {
          await dal.settings.set(DEMO_SEEDED_SETTING, true);
          if (prismProjects.length === 0) {
            const demoProjects = firstLoad.projects.map(withDerivedFinancials);
            await dal.projects.bulkCreate(demoProjects);
            await Promise.all(firstLoad.ideas.map((idea) => dal.ideas.create(idea)));
            await dal.portfolio.upsert(firstLoad.portfolio);
            set({
              prismProjects: demoProjects,
              prismIdeas: firstLoad.ideas,
              prismPortfolio: firstLoad.portfolio,
            });
            return;
          }
        }

        // Stored derived values (PV, ECV, PI...) can be stale; the formulas are the source of truth.
        set({ prismProjects: prismProjects.map(withDerivedFinancials), prismIdeas, prismPortfolio });
      } catch (err) {
        console.error('[prism-project-slice] DAL load failed.', err);
        toast.error('Failed to load saved data.');
        set({ prismProjects: [], prismIdeas: [], prismPortfolio: null });
      }
    })().finally(() => {
      _loadPromise = null;
    });

    return _loadPromise;
  },

  addPrismProject: (project) => {
    const withCalcs = withDerivedFinancials(project);
    set(
      produce((state: PrismProjectSlice) => {
        state.prismProjects.push(withCalcs);
      }),
    );
    persist((dal) => dal.projects.create(withCalcs));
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

  updatePrismPortfolio: (patch) => {
    let updatedPortfolio: Portfolio | undefined;
    set(
      produce((state: PrismProjectSlice) => {
        if (!state.prismPortfolio) {
          console.warn('[prism-project-slice] updatePrismPortfolio called with null portfolio');
          return;
        }
        state.prismPortfolio = {
          ...state.prismPortfolio,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        updatedPortfolio = state.prismPortfolio;
      }),
    );
    if (updatedPortfolio) {
      const portfolio = updatedPortfolio;
      persist((dal) => dal.portfolio.upsert(portfolio));
    }
  },
});
