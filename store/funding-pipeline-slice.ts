import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import type { FundingOpportunity, FundingOpportunityStage } from '@/types/funding-opportunity';
import { createEntityCrud } from './create-entity-slice';
import { getRepo } from './repo-ref';
import type { AppStore } from './index';

const CLOSED_STAGES = new Set<FundingOpportunityStage>(['awarded', 'declined']);

export interface FundingPipelineSlice {
  fundingOpportunities: FundingOpportunity[];
  loadFundingOpportunities: () => Promise<void>;
  addFundingOpportunity: (opportunity: Omit<FundingOpportunity, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateFundingOpportunity: (id: string, patch: Partial<FundingOpportunity>) => Promise<void>;
  deleteFundingOpportunity: (id: string) => Promise<void>;
  advanceFundingStage: (id: string, newStage: FundingOpportunityStage) => Promise<void>;
  weightedPipelineValue: () => number;
}

const crud = createEntityCrud<FundingOpportunity>('fundingOpportunities', 'fundingOpportunities', 'funding opportunity');

export const createFundingPipelineSlice: StateCreator<AppStore, [], [], FundingPipelineSlice> = (set, get) => {
  const { load, add, update, remove } = crud(set, get);
  return {
    fundingOpportunities: [],
    loadFundingOpportunities: load,
    addFundingOpportunity: add,
    updateFundingOpportunity: update,
    deleteFundingOpportunity: remove,
    advanceFundingStage: async (id, newStage) => {
      try {
        const updated = await getRepo().fundingOpportunities.update(id, { stage: newStage });
        set((state: any) => ({
          fundingOpportunities: state.fundingOpportunities.map((opportunity: FundingOpportunity) =>
            opportunity.id === id ? updated : opportunity,
          ),
        }));
        toast.success(`Moved to ${newStage}`);
      } catch (error) {
        console.error('Failed to advance funding stage:', error);
        toast.error('Failed to advance stage');
      }
    },
    weightedPipelineValue: () =>
      get()
        .fundingOpportunities.filter((opportunity) => !CLOSED_STAGES.has(opportunity.stage))
        .reduce((sum, opportunity) => sum + opportunity.amount * (opportunity.awardProbability / 100), 0),
  };
};
