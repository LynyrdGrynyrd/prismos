/**
 * PrismOS Scenario Slice — stores scenario configurations for what-if portfolio analysis.
 *
 * Persists to localStorage key `prismos-scenarios`.
 * Zod safeParse on every hydration; silent recovery to empty array on failure.
 */

import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { ScenarioSchema } from '@/types/scenario';
import type { Scenario } from '@/types/scenario';
import type { AppStore } from './index';
import { tryGetDAL, isDALInitialized, isDbModeEnabled } from './dal-provider';

let scenarioLoadPromise: Promise<void> | null = null;

// ---------------------------------------------------------------------------
// localStorage key
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'prismos-scenarios';

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

function loadFromStorage(): Scenario[] {
  if (isDbModeEnabled()) return [];
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const records: Scenario[] = [];
    for (const item of parsed) {
      const result = ScenarioSchema.safeParse(item);
      if (result.success) {
        records.push(result.data);
      } else {
        console.warn('[scenario-slice] Skipping invalid record on hydration.', result.error.issues);
      }
    }
    return records;
  } catch (error) {
    console.warn('[scenario-slice] Failed to read from localStorage, using empty array.', error);
    return [];
  }
}

function saveToStorage(records: Scenario[]): void {
  if (isDbModeEnabled()) return;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (error) {
    console.error('[scenario-slice] Failed to write to localStorage.', error);
  }
}

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface ScenarioSlice {
  /** All persisted scenarios. */
  scenarios: Scenario[];
  /** Whether scenarios have been loaded at least once for this app session. */
  isScenariosHydrated: boolean;
  /** Load scenarios from DAL (with localStorage fallback) or localStorage. */
  loadScenarios: () => Promise<void>;
  /** Create a new scenario with all active projects included by default. */
  createScenario: (name: string, includedProjectIds?: string[]) => Scenario;
  /** Partially update an existing scenario by id. */
  updateScenario: (id: string, patch: Partial<Omit<Scenario, 'id' | 'createdAt'>>) => void;
  /** Delete a scenario by id. */
  deleteScenario: (id: string) => void;
  /** Toggle a project in/out of a scenario's included list. */
  toggleProjectInScenario: (scenarioId: string, projectId: string) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createScenarioSlice: StateCreator<AppStore, [], [], ScenarioSlice> = (set, get) => ({
  scenarios: [],
  isScenariosHydrated: false,

  loadScenarios: () => {
    if (scenarioLoadPromise) return scenarioLoadPromise;

    scenarioLoadPromise = (async () => {
      if (isDALInitialized()) {
        const dal = tryGetDAL();
        if (!dal) {
          throw new Error('[scenario-slice] DAL marked initialized but unavailable.');
        }

        try {
          const records = await dal.scenarios.list();
          set({ scenarios: records, isScenariosHydrated: true });
          return;
        } catch (err) {
          console.error('[scenario-slice] DAL load failed.', err);
          set({ scenarios: [], isScenariosHydrated: true });
          return;
        }
      }

      set({ scenarios: loadFromStorage(), isScenariosHydrated: true });
    })().finally(() => {
      scenarioLoadPromise = null;
    });

    return scenarioLoadPromise;
  },

  createScenario: (name, includedProjectIds) => {
    const now = new Date().toISOString();
    const ids = includedProjectIds ?? get().prismProjects
      .filter(p => p.status === 'active')
      .map(p => p.id);

    const newScenario: Scenario = {
      id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      includedProjectIds: ids,
      createdAt: now,
      updatedAt: now,
    };

    set(
      produce((state: ScenarioSlice) => {
        state.scenarios.push(newScenario);
        saveToStorage(state.scenarios);
      }),
    );

    if (isDALInitialized()) {
      tryGetDAL()?.scenarios.create(newScenario).catch(toast.error);
    }

    return newScenario;
  },

  updateScenario: (id, patch) => {
    let updated: Scenario | undefined;

    set(
      produce((state: ScenarioSlice) => {
        const idx = state.scenarios.findIndex(s => s.id === id);
        if (idx === -1) return;
        state.scenarios[idx] = {
          ...state.scenarios[idx]!,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        updated = state.scenarios[idx];
        saveToStorage(state.scenarios);
      }),
    );

    if (isDALInitialized() && updated) {
      tryGetDAL()?.scenarios.update(id, updated).catch(toast.error);
    }
  },

  deleteScenario: (id) => {
    set(
      produce((state: ScenarioSlice) => {
        state.scenarios = state.scenarios.filter(s => s.id !== id);
        saveToStorage(state.scenarios);
      }),
    );

    if (isDALInitialized()) {
      tryGetDAL()?.scenarios.delete(id).catch(toast.error);
    }
  },

  toggleProjectInScenario: (scenarioId, projectId) => {
    let updated: Scenario | undefined;

    set(
      produce((state: ScenarioSlice) => {
        const scenario = state.scenarios.find(s => s.id === scenarioId);
        if (!scenario) return;

        const idx = scenario.includedProjectIds.indexOf(projectId);
        if (idx === -1) {
          scenario.includedProjectIds.push(projectId);
        } else {
          scenario.includedProjectIds.splice(idx, 1);
        }
        scenario.updatedAt = new Date().toISOString();
        updated = scenario;
        saveToStorage(state.scenarios);
      }),
    );

    if (isDALInitialized() && updated) {
      tryGetDAL()?.scenarios.update(scenarioId, updated).catch(toast.error);
    }
  },
});
