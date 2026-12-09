/**
 * PrismOS Scenario Slice — stores scenario configurations for what-if portfolio analysis.
 *
 * Loads and saves through the DAL only (see `persist` in prism-project-write.ts).
 */

import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import type { AppStore } from '@/composition/store/index';
import { getDAL } from '@/composition/store/dal-provider';
import { isActiveProject } from '@/modules/projects/model';
import { persist } from '@/modules/projects/state';

let scenarioLoadPromise: Promise<void> | null = null;

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface ScenarioSlice {
  /** All persisted scenarios. */
  scenarios: Scenario[];
  /** Whether scenarios have been loaded at least once for this app session. */
  isScenariosHydrated: boolean;
  /** Load scenarios through the DAL. */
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
      try {
        const records = await getDAL().scenarios.list();
        set({ scenarios: records, isScenariosHydrated: true });
      } catch (err) {
        console.error('[scenario-slice] DAL load failed.', err);
        set({ scenarios: [], isScenariosHydrated: true });
      }
    })().finally(() => {
      scenarioLoadPromise = null;
    });

    return scenarioLoadPromise;
  },

  createScenario: (name, includedProjectIds) => {
    const now = new Date().toISOString();
    const ids = includedProjectIds ?? get().prismProjects
      .filter(isActiveProject)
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
      }),
    );
    persist((dal) => dal.scenarios.create(newScenario));

    return newScenario;
  },

  updateScenario: (id, patch) => {
    const existing = get().scenarios.find((s) => s.id === id);
    if (!existing) return;
    const updated: Scenario = { ...existing, ...patch, updatedAt: new Date().toISOString() };

    set(
      produce((state: ScenarioSlice) => {
        const idx = state.scenarios.findIndex((s) => s.id === id);
        if (idx !== -1) state.scenarios[idx] = updated;
      }),
    );
    persist((dal) => dal.scenarios.update(id, updated));
  },

  deleteScenario: (id) => {
    set(
      produce((state: ScenarioSlice) => {
        state.scenarios = state.scenarios.filter((s) => s.id !== id);
      }),
    );
    persist((dal) => dal.scenarios.delete(id));
  },

  toggleProjectInScenario: (scenarioId, projectId) => {
    const scenario = get().scenarios.find((s) => s.id === scenarioId);
    if (!scenario) return;
    const includedProjectIds = scenario.includedProjectIds.includes(projectId)
      ? scenario.includedProjectIds.filter((id) => id !== projectId)
      : [...scenario.includedProjectIds, projectId];
    get().updateScenario(scenarioId, { includedProjectIds });
  },
});
