import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import type { PortfolioConfig } from '@/types/portfolio';
import { getRepo } from './repo-ref';
import type { AppStore } from './index';

export interface PortfolioSlice {
  portfolioConfig: PortfolioConfig | null;
  loadPortfolioConfig: () => Promise<void>;
  updatePortfolioConfig: (patch: Partial<PortfolioConfig>) => Promise<void>;
}

export const createPortfolioSlice: StateCreator<AppStore, [], [], PortfolioSlice> = (set) => ({
  portfolioConfig: null,

  loadPortfolioConfig: async () => {
    try {
      const portfolioConfig = await getRepo().portfolioConfig.get();
      set({ portfolioConfig });
    } catch (error) {
      console.error('Failed to load portfolio config:', error);
      toast.error('Failed to load portfolio configuration');
    }
  },

  updatePortfolioConfig: async (patch) => {
    try {
      const portfolioConfig = await getRepo().portfolioConfig.update(patch);
      set({ portfolioConfig });
    } catch (error) {
      console.error('Failed to update portfolio config:', error);
      toast.error('Failed to save portfolio changes');
    }
  },
});
