import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import type { GovernanceEvent } from '@/types/governance-event';
import type { GeneratedReport } from '@/types/report-template';
import { getRepo } from './repo-ref';
import type { AppStore } from './index';

export interface GovernanceSlice {
  governanceEvents: GovernanceEvent[];
  generatedReports: GeneratedReport[];
  loadGovernanceData: () => Promise<void>;
  addGovernanceEvent: (event: Omit<GovernanceEvent, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateGovernanceEvent: (id: string, patch: Partial<GovernanceEvent>) => Promise<void>;
  deleteGovernanceEvent: (id: string) => Promise<void>;
  addGeneratedReport: (report: Omit<GeneratedReport, 'id' | 'createdAt'>) => Promise<void>;
  deleteGeneratedReport: (id: string) => Promise<void>;
}

export const createGovernanceSlice: StateCreator<AppStore, [], [], GovernanceSlice> = (set, get) => ({
  governanceEvents: [],
  generatedReports: [],

  loadGovernanceData: async () => {
    try {
      const portfolioConfig = await getRepo().portfolioConfig.get();
      set({
        governanceEvents: portfolioConfig.governanceEvents,
        generatedReports: portfolioConfig.generatedReports,
      });
    } catch (error) {
      console.error('Failed to load governance data:', error);
      toast.error('Failed to load governance data');
    }
  },

  addGovernanceEvent: async (input) => {
    try {
      const timestamp = new Date().toISOString();
      const governanceEvent: GovernanceEvent = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const governanceEvents = [...get().governanceEvents, governanceEvent];
      const portfolioConfig = await getRepo().portfolioConfig.update({ governanceEvents });
      set({ governanceEvents, portfolioConfig });
      toast.success('Governance event added');
    } catch (error) {
      console.error('Failed to add governance event:', error);
      toast.error('Failed to add governance event');
    }
  },

  updateGovernanceEvent: async (id, patch) => {
    try {
      const governanceEvents = get().governanceEvents.map((event) => (
        event.id === id ? { ...event, ...patch, updatedAt: new Date().toISOString() } : event
      ));
      const portfolioConfig = await getRepo().portfolioConfig.update({ governanceEvents });
      set({ governanceEvents, portfolioConfig });
    } catch (error) {
      console.error('Failed to update governance event:', error);
      toast.error('Failed to save governance event');
    }
  },

  deleteGovernanceEvent: async (id) => {
    try {
      const governanceEvents = get().governanceEvents.filter((event) => event.id !== id);
      const portfolioConfig = await getRepo().portfolioConfig.update({ governanceEvents });
      set({ governanceEvents, portfolioConfig });
      toast.success('Governance event removed');
    } catch (error) {
      console.error('Failed to delete governance event:', error);
      toast.error('Failed to delete governance event');
    }
  },

  addGeneratedReport: async (input) => {
    try {
      const generatedReport: GeneratedReport = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      const generatedReports = [...get().generatedReports, generatedReport];
      const portfolioConfig = await getRepo().portfolioConfig.update({ generatedReports });
      set({ generatedReports, portfolioConfig });
      toast.success('Report saved');
    } catch (error) {
      console.error('Failed to add generated report:', error);
      toast.error('Failed to save report');
    }
  },

  deleteGeneratedReport: async (id) => {
    try {
      const generatedReports = get().generatedReports.filter((report) => report.id !== id);
      const portfolioConfig = await getRepo().portfolioConfig.update({ generatedReports });
      set({ generatedReports, portfolioConfig });
      toast.success('Report removed');
    } catch (error) {
      console.error('Failed to delete generated report:', error);
      toast.error('Failed to delete report');
    }
  },
});
