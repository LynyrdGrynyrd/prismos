/**
 * PrismOS Prism Project Slice — manages projects, ideas and the portfolio container.
 *
 * Persistence goes through the DAL only (see `persist` in prism-project-write.ts).
 * In localStorage mode the DAL's localStorage adapter is the single writer.
 *
 * Demo data is seeded once, the first time the app loads, and a settings flag
 * records that it happened. Clearing the portfolio later does not bring it back.
 *
 * @see types/prism-project.ts
 * @see data/demo-portfolio.ts
 */

import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { calculateAllFinancials } from '@/lib/financial-calculator';
import type { PrismProject } from '@/types/prism-project';
import type { IdeaModel } from '@/types/idea-model';
import type { Portfolio } from '@/types/prism-portfolio';
import { DEMO_PROJECTS, DEMO_IDEAS, DEMO_PORTFOLIO } from '@/data/demo-portfolio';
import type { AppStore } from './index';
import { getDAL } from './dal-provider';
import {
  cancelQueuedPrismProjectWrite,
  dalWriteError,
  finalizePrismProjectUpdate,
  persist,
  persistPrismProjectUpdate,
} from './prism-project-write';

function withDerivedFinancials(project: PrismProject): PrismProject {
  return { ...project, financials: calculateAllFinancials(project.financials, project.gateNumber) };
}

// Module-level deduplication guard for loadPrismData
let _loadPromise: Promise<void> | null = null;

/** Settings key recording that demo data has been seeded once. */
export const DEMO_SEEDED_SETTING = 'prismos-demo-seeded';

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
   * Seeds the demo portfolio on the very first load only.
   */
  loadPrismData: () => Promise<void>;

  /** Add a new PrismProject. Recalculates financials before storing. */
  addPrismProject: (project: PrismProject) => void;

  /** Update a PrismProject by ID (partial patch). Recalculates financials if any financial field changed. */
  updatePrismProject: (id: string, patch: Partial<PrismProject>) => void;

  /** Delete a PrismProject by ID. */
  deletePrismProject: (id: string) => void;

  /** Add an idea to the ideas pipeline. */
  addPrismIdea: (idea: IdeaModel) => void;

  /** Update an idea by ID. */
  updatePrismIdea: (id: string, patch: Partial<IdeaModel>) => void;

  /** Delete an idea by ID. */
  deletePrismIdea: (id: string) => void;

  /** Update the portfolio container metadata. */
  updatePrismPortfolio: (patch: Partial<Portfolio>) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismProjectSlice: StateCreator<AppStore, [], [], PrismProjectSlice> = (set, get) => ({
  prismProjects: [],
  prismIdeas: [],
  prismPortfolio: null,

  loadPrismData: () => {
    if (_loadPromise) return _loadPromise;

    _loadPromise = (async () => {
      const dal = getDAL();

      try {
        const [prismProjects, prismIdeas, prismPortfolio, seeded] = await Promise.all([
          dal.projects.list(),
          dal.ideas.list(),
          dal.portfolio.get(),
          dal.settings.get(DEMO_SEEDED_SETTING),
        ]);

        if (!seeded) {
          await dal.settings.set(DEMO_SEEDED_SETTING, true);
          if (prismProjects.length === 0) {
            const demoProjects = DEMO_PROJECTS.map(withDerivedFinancials);
            await dal.projects.bulkCreate(demoProjects);
            await Promise.all(DEMO_IDEAS.map((idea) => dal.ideas.create(idea)));
            await dal.portfolio.upsert(DEMO_PORTFOLIO);
            set({
              prismProjects: demoProjects,
              prismIdeas: DEMO_IDEAS,
              prismPortfolio: DEMO_PORTFOLIO,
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

  updatePrismProject: (id, patch) => {
    let updatedProject: PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((candidate) => candidate.id === id);
        if (!project) {
          console.error(`[prism-project-slice] updatePrismProject: project ${id} not found`);
          return;
        }

        Object.assign(project, patch);

        // Re-run financial calculation if any financial or gate field changed
        if (patch.financials !== undefined || patch.gateNumber !== undefined) {
          project.financials = calculateAllFinancials(project.financials, project.gateNumber);
        }

        updatedProject = finalizePrismProjectUpdate(
          state,
          id,
          `[prism-project-slice] updatePrismProject: project ${id} not found`,
        );
      }),
    );
    persistPrismProjectUpdate(id, updatedProject, dalWriteError);
  },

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
    let updatedIdea: (typeof patch & { updatedAt: string }) | undefined;
    set(
      produce((state: PrismProjectSlice) => {
        const idx = state.prismIdeas.findIndex((i) => i.id === id);
        if (idx === -1) {
          console.error(`[prism-project-slice] updatePrismIdea: idea ${id} not found`);
          return;
        }
        const merged = {
          ...state.prismIdeas[idx],
          ...patch,
          updatedAt: new Date().toISOString(),
        };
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
