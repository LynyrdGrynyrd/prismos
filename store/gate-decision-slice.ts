import type { StateCreator } from 'zustand';
import type { GateDecision } from '@/types/gate-decision';
import { createEntityCrud } from './create-entity-slice';
import type { AppStore } from './index';

export interface GateDecisionSlice {
  gateDecisions: GateDecision[];
  loadGateDecisions: () => Promise<void>;
  addGateDecision: (decision: Omit<GateDecision, 'id'>) => Promise<void>;
  updateGateDecision: (id: string, patch: Partial<GateDecision>) => Promise<void>;
  deleteGateDecision: (id: string) => Promise<void>;
  decisionsForProject: (projectId: string) => GateDecision[];
}

const crud = createEntityCrud<GateDecision>('gateDecisions', 'gateDecisions', 'gate decision');

export const createGateDecisionSlice: StateCreator<AppStore, [], [], GateDecisionSlice> = (set, get) => {
  const { load, add, update, remove } = crud(set, get);
  return {
    gateDecisions: [],
    loadGateDecisions: load,
    addGateDecision: add,
    updateGateDecision: update,
    deleteGateDecision: remove,
    decisionsForProject: (projectId) => get().gateDecisions.filter((decision) => decision.projectId === projectId),
  };
};
