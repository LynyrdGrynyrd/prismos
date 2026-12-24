/**
 * PrismOS Scenario Slice — stores scenario configurations for what-if portfolio analysis.
 *
 * Loads and saves through the DAL only (modules/projects/state/shared-records.ts).
 */

import type { StateCreator } from 'zustand';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import type { AppStore } from '@/composition/store/index';
import { isActiveProject } from '@/modules/projects/model';
import { loadShared, recordWriter, withStored } from '@/modules/projects/state';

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
  /** Create a new scenario with all active projects included by default. `onSettled` hears whether it was saved. */
  createScenario: (name: string, includedProjectIds?: string[], onSettled?: (saved: boolean) => void) => Scenario;
  /** Partially update an existing scenario by id. Resolves to whether it was saved. */
  updateScenario: (id: string, patch: Partial<Omit<Scenario, 'id' | 'createdAt'>>) => Promise<boolean>;
  /** Delete a scenario by id. Resolves to whether it is gone. */
  deleteScenario: (id: string) => Promise<boolean>;
  /** Toggle a project in/out of a scenario's included list. */
  toggleProjectInScenario: (scenarioId: string, projectId: string) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createScenarioSlice: StateCreator<AppStore, [], [], ScenarioSlice> = (set, get) => {
  const writer = recordWriter<Scenario>({
    name: (scenario) => `“${scenario.name}”`,
    putBack: (id, stored) => set((state) => ({ scenarios: withStored(state.scenarios, id, stored) })),
    reload: () => get().loadScenarios(),
  });

  return {
    scenarios: [],
    isScenariosHydrated: false,

    loadScenarios: () =>
      loadShared(set, 'scenarios', (dal) => dal.scenarios.list(), (scenarios) => {
        writer.remember(scenarios);
        return { scenarios, isScenariosHydrated: true };
      }),

    createScenario: (name, includedProjectIds, onSettled) => {
      const now = new Date().toISOString();
      const scenario: Scenario = {
        id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name,
        includedProjectIds: includedProjectIds ?? get().prismProjects.filter(isActiveProject).map((p) => p.id),
        createdAt: now,
        updatedAt: now,
      };
      set((state) => ({ scenarios: [...state.scenarios, scenario] }));
      void writer.save(scenario, (dal) => dal.scenarios.create(scenario)).then(onSettled);
      return scenario;
    },

    updateScenario: async (id, patch) => {
      const existing = get().scenarios.find((s) => s.id === id);
      if (!existing) return false;
      const updated: Scenario = { ...existing, ...patch, updatedAt: new Date().toISOString() };
      set((state) => ({ scenarios: withStored(state.scenarios, id, updated) }));
      return writer.save(updated, (dal) => dal.scenarios.update(id, updated));
    },

    deleteScenario: async (id) => {
      const existing = get().scenarios.find((s) => s.id === id);
      if (!existing) return false;
      set((state) => ({ scenarios: state.scenarios.filter((s) => s.id !== id) }));
      return writer.remove(existing, (dal) => dal.scenarios.delete(id));
    },

    toggleProjectInScenario: (scenarioId, projectId) => {
      const scenario = get().scenarios.find((s) => s.id === scenarioId);
      if (!scenario) return;
      const includedProjectIds = scenario.includedProjectIds.includes(projectId)
        ? scenario.includedProjectIds.filter((id) => id !== projectId)
        : [...scenario.includedProjectIds, projectId];
      void get().updateScenario(scenarioId, { includedProjectIds });
    },
  };
};
