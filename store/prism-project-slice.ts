/**
 * PrismOS Prism Project Slice — manages the PrismProject array.
 *
 * PrismProject is the authoritative project entity for PrismOS (see types/prism-project.ts).
 * The legacy `projects` array (pic-innovationos Project type) is preserved for backward
 * compatibility; this slice manages the new `prismProjects` array separately.
 *
 * Persists via the repo abstraction when available. Falls back to localStorage directly
 * for first-visit demo data loading (before the repo is wired up).
 *
 * Demo data: on first visit (no `prismos-prism-projects` key in localStorage),
 * loads DEMO_PROJECTS and DEMO_IDEAS from data/demo-portfolio.ts.
 *
 * @see types/prism-project.ts
 * @see data/demo-portfolio.ts
 */

import { produce } from 'immer';
import { toast } from 'sonner';
import { z } from 'zod';
import type { StateCreator } from 'zustand';
import { calculateAllFinancials } from '@/lib/financial-calculator';
import { PrismProjectSchema } from '@/types/prism-project';
import type { PrismProject } from '@/types/prism-project';
import { IdeaModelSchema } from '@/types/idea-model';
import type { IdeaModel } from '@/types/idea-model';
import type { Portfolio } from '@/types/prism-portfolio';
import { PortfolioSchema } from '@/types/prism-portfolio';
import { DEMO_PROJECTS, DEMO_IDEAS, DEMO_PORTFOLIO } from '@/data/demo-portfolio';
import type { AppStore } from './index';
import { saveProjectsToStorage } from './prism-storage';
import { tryGetDAL, isDALInitialized, isDbModeEnabled } from './dal-provider';
import { finalizePrismProjectUpdate, persistPrismProjectUpdate } from './prism-project-write';

// Module-level deduplication guard for loadPrismData
let _loadPromise: Promise<void> | null = null;

// ---------------------------------------------------------------------------
// localStorage keys
// ---------------------------------------------------------------------------

const PROJECTS_KEY = 'prismos-prism-projects';
const IDEAS_KEY = 'prismos-prism-ideas';
const PORTFOLIO_KEY = 'prismos-prism-portfolio';

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

const PrismProjectArraySchema = z.array(PrismProjectSchema);
const IdeaModelArraySchema = z.array(IdeaModelSchema);

function isFirstVisit(): boolean {
  if (isDbModeEnabled()) return false;
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(PROJECTS_KEY) === null;
}

function dalWriteError(err: unknown): void {
  console.error('DAL write failed:', err);
  toast.error('Save failed — your changes may not persist.');
}

function loadProjectsFromStorage(): PrismProject[] {
  if (isDbModeEnabled()) return [];
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    const result = PrismProjectArraySchema.safeParse(parsed);

    if (result.success) return result.data;

    console.warn('[prism-project-slice] Projects validation failed, using empty array.', result.error.issues);
    return [];
  } catch (error) {
    console.warn('[prism-project-slice] Failed to read projects from localStorage.', error);
    return [];
  }
}

function loadIdeasFromStorage(): IdeaModel[] {
  if (isDbModeEnabled()) return [];
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(IDEAS_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    const result = IdeaModelArraySchema.safeParse(parsed);

    if (result.success) return result.data;

    console.warn('[prism-project-slice] Ideas validation failed, using empty array.', result.error.issues);
    return [];
  } catch (error) {
    console.warn('[prism-project-slice] Failed to read ideas from localStorage.', error);
    return [];
  }
}

function loadPortfolioFromStorage(): Portfolio | null {
  if (isDbModeEnabled()) return null;
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(PORTFOLIO_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    const result = PortfolioSchema.safeParse(parsed);

    if (result.success) return result.data;

    console.warn('[prism-project-slice] Portfolio validation failed.', result.error.issues);
    return null;
  } catch (error) {
    console.warn('[prism-project-slice] Failed to read portfolio from localStorage.', error);
    return null;
  }
}

function saveIdeasToStorage(ideas: IdeaModel[]): void {
  if (isDbModeEnabled()) return;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(IDEAS_KEY, JSON.stringify(ideas));
  } catch (error) {
    console.error('[prism-project-slice] Failed to write ideas to localStorage.', error);
  }
}

function savePortfolioToStorage(portfolio: Portfolio): void {
  if (isDbModeEnabled()) return;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(portfolio));
  } catch (error) {
    console.error('[prism-project-slice] Failed to write portfolio to localStorage.', error);
  }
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
   * Load prismProjects, prismIdeas, and prismPortfolio from localStorage.
   * On first visit (no existing key), loads DEMO_PROJECTS, DEMO_IDEAS, DEMO_PORTFOLIO.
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
      if (isDALInitialized()) {
        const dal = tryGetDAL();
        if (!dal) {
          throw new Error('[prism-project-slice] DAL marked initialized but unavailable.');
        }

        try {
          const [prismProjects, prismIdeas, prismPortfolio] = await Promise.all([
            dal.projects.list(),
            dal.ideas.list(),
            dal.portfolio.get(),
          ]);

          if (prismProjects.length === 0) {
            await dal.projects.bulkCreate(DEMO_PROJECTS);
            await Promise.all(DEMO_IDEAS.map((idea) => dal.ideas.create(idea)));
            await dal.portfolio.upsert(DEMO_PORTFOLIO);
            set({
              prismProjects: DEMO_PROJECTS,
              prismIdeas: DEMO_IDEAS,
              prismPortfolio: DEMO_PORTFOLIO,
            });
            return;
          }

          set({ prismProjects, prismIdeas, prismPortfolio });
          return;
        } catch (err) {
          console.error('[prism-project-slice] DAL load failed.', err);
          set({ prismProjects: [], prismIdeas: [], prismPortfolio: null });
          return;
        }
      }

      if (isFirstVisit()) {
        saveProjectsToStorage(DEMO_PROJECTS);
        saveIdeasToStorage(DEMO_IDEAS);
        savePortfolioToStorage(DEMO_PORTFOLIO);
        set({
          prismProjects: DEMO_PROJECTS,
          prismIdeas: DEMO_IDEAS,
          prismPortfolio: DEMO_PORTFOLIO,
        });
        return;
      }

      const prismProjects = loadProjectsFromStorage();
      const prismIdeas = loadIdeasFromStorage();
      const prismPortfolio = loadPortfolioFromStorage();
      set({ prismProjects, prismIdeas, prismPortfolio });
    })().finally(() => {
      _loadPromise = null;
    });

    return _loadPromise;
  },

  addPrismProject: (project) => {
    const withCalcs: PrismProject = {
      ...project,
      financials: calculateAllFinancials(project.financials, project.gateNumber),
    };
    set(
      produce((state: PrismProjectSlice) => {
        state.prismProjects.push(withCalcs);
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    tryGetDAL()?.projects.create(withCalcs).catch(dalWriteError);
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
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    tryGetDAL()?.projects.delete(id).catch(dalWriteError);
    toast.success('Project deleted');
  },

  addPrismIdea: (idea) => {
    set(
      produce((state: PrismProjectSlice) => {
        state.prismIdeas.push(idea);
        saveIdeasToStorage(state.prismIdeas);
      }),
    );
    tryGetDAL()?.ideas.create(idea).catch(dalWriteError);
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
        saveIdeasToStorage(state.prismIdeas);
      }),
    );
    if (updatedIdea) {
      tryGetDAL()?.ideas.update(id, updatedIdea).catch(dalWriteError);
    }
  },

  deletePrismIdea: (id) => {
    set(
      produce((state: PrismProjectSlice) => {
        state.prismIdeas = state.prismIdeas.filter((i) => i.id !== id);
        saveIdeasToStorage(state.prismIdeas);
      }),
    );
    tryGetDAL()?.ideas.delete(id).catch(dalWriteError);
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
        savePortfolioToStorage(state.prismPortfolio);
      }),
    );
    if (updatedPortfolio && isDALInitialized()) {
      tryGetDAL()?.portfolio.upsert(updatedPortfolio).catch(dalWriteError);
    }
  },
});
