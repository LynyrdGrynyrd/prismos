import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import type { GovernanceEvent } from '@/types/governance-event';
import type { GeneratedReport } from '@/types/report-template';
import { loadLegacyPortfolioConfig, updateLegacyPortfolioConfig } from './legacy-domain-repo';
import { setLegacyPortfolioConfig } from './legacy-domain-state';
import type { AppStore } from './index';

export interface GovernanceSlice {
  loadGovernanceData: () => Promise<void>;
  addGovernanceEvent: (event: Omit<GovernanceEvent, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateGovernanceEvent: (id: string, patch: Partial<GovernanceEvent>) => Promise<void>;
  deleteGovernanceEvent: (id: string) => Promise<void>;
  addGeneratedReport: (report: Omit<GeneratedReport, 'id' | 'createdAt'>) => Promise<void>;
  deleteGeneratedReport: (id: string) => Promise<void>;
}

function createGovernanceEventRecord(
  input: Omit<GovernanceEvent, 'id' | 'createdAt' | 'updatedAt'>,
): GovernanceEvent {
  const timestamp = new Date().toISOString();

  return {
    ...input,
    id: crypto.randomUUID(),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function updateGovernanceEventRecords(
  events: GovernanceEvent[],
  id: string,
  patch: Partial<GovernanceEvent>,
): GovernanceEvent[] {
  return events.map((event) => (
    event.id === id ? { ...event, ...patch, updatedAt: new Date().toISOString() } : event
  ));
}

function removeGovernanceEventRecord(events: GovernanceEvent[], id: string): GovernanceEvent[] {
  return events.filter((event) => event.id !== id);
}

function createGeneratedReportRecord(
  input: Omit<GeneratedReport, 'id' | 'createdAt'>,
): GeneratedReport {
  return {
    ...input,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
}

function removeGeneratedReportRecord(reports: GeneratedReport[], id: string): GeneratedReport[] {
  return reports.filter((report) => report.id !== id);
}

export const createGovernanceSlice: StateCreator<AppStore, [], [], GovernanceSlice> = (set, get) => ({
  loadGovernanceData: async () => {
    try {
      const portfolioConfig = await loadLegacyPortfolioConfig();
      set(
        produce((state: Pick<AppStore, 'portfolioConfig'>) => {
          setLegacyPortfolioConfig(state, portfolioConfig);
        }),
      );
    } catch (error) {
      console.error('Failed to load governance data:', error);
      toast.error('Failed to load governance data');
    }
  },

  addGovernanceEvent: async (input) => {
    try {
      const governanceEvent = createGovernanceEventRecord(input);
      const governanceEvents = [...(get().portfolioConfig?.governanceEvents ?? []), governanceEvent];
      const portfolioConfig = await updateLegacyPortfolioConfig({ governanceEvents });
      set(
        produce((state: Pick<AppStore, 'portfolioConfig'>) => {
          setLegacyPortfolioConfig(state, portfolioConfig);
        }),
      );
      toast.success('Governance event added');
    } catch (error) {
      console.error('Failed to add governance event:', error);
      toast.error('Failed to add governance event');
    }
  },

  updateGovernanceEvent: async (id, patch) => {
    try {
      const governanceEvents = updateGovernanceEventRecords(
        get().portfolioConfig?.governanceEvents ?? [],
        id,
        patch,
      );
      const portfolioConfig = await updateLegacyPortfolioConfig({ governanceEvents });
      set(
        produce((state: Pick<AppStore, 'portfolioConfig'>) => {
          setLegacyPortfolioConfig(state, portfolioConfig);
        }),
      );
    } catch (error) {
      console.error('Failed to update governance event:', error);
      toast.error('Failed to save governance event');
    }
  },

  deleteGovernanceEvent: async (id) => {
    try {
      const governanceEvents = removeGovernanceEventRecord(
        get().portfolioConfig?.governanceEvents ?? [],
        id,
      );
      const portfolioConfig = await updateLegacyPortfolioConfig({ governanceEvents });
      set(
        produce((state: Pick<AppStore, 'portfolioConfig'>) => {
          setLegacyPortfolioConfig(state, portfolioConfig);
        }),
      );
      toast.success('Governance event removed');
    } catch (error) {
      console.error('Failed to delete governance event:', error);
      toast.error('Failed to delete governance event');
    }
  },

  addGeneratedReport: async (input) => {
    try {
      const generatedReport = createGeneratedReportRecord(input);
      const generatedReports = [...(get().portfolioConfig?.generatedReports ?? []), generatedReport];
      const portfolioConfig = await updateLegacyPortfolioConfig({ generatedReports });
      set(
        produce((state: Pick<AppStore, 'portfolioConfig'>) => {
          setLegacyPortfolioConfig(state, portfolioConfig);
        }),
      );
      toast.success('Report saved');
    } catch (error) {
      console.error('Failed to add generated report:', error);
      toast.error('Failed to save report');
    }
  },

  deleteGeneratedReport: async (id) => {
    try {
      const generatedReports = removeGeneratedReportRecord(
        get().portfolioConfig?.generatedReports ?? [],
        id,
      );
      const portfolioConfig = await updateLegacyPortfolioConfig({ generatedReports });
      set(
        produce((state: Pick<AppStore, 'portfolioConfig'>) => {
          setLegacyPortfolioConfig(state, portfolioConfig);
        }),
      );
      toast.success('Report removed');
    } catch (error) {
      console.error('Failed to delete generated report:', error);
      toast.error('Failed to delete report');
    }
  },
});
