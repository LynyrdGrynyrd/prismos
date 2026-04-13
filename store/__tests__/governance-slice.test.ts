import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '../index';
import { setRepo } from '../repo-ref';
import { makeStubRepo } from './test-helpers';
import type { Repository } from '@/repo/types';
import type { PortfolioConfig } from '@/types/portfolio';
import type { GovernanceEvent } from '@/types/governance-event';
import type { GeneratedReport } from '@/types/report-template';

const BASE_EVENT: GovernanceEvent = {
  id: 'event-1',
  title: 'Board Meeting',
  type: 'board-meeting',
  date: '2024-03-20',
  time: '10:00',
  location: 'Virtual',
  description: 'Quarterly board review',
  completed: false,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
};

const BASE_REPORT: GeneratedReport = {
  id: 'report-1',
  templateAudience: 'board',
  title: 'Quarterly Impact Report',
  generatedAt: '2024-03-15T00:00:00.000Z',
  generatedBy: 'admin',
  sections: [
    {
      id: 'sec-1',
      title: 'Executive Summary',
      type: 'narrative',
      content: 'Summary text',
      order: 1,
    },
  ],
  createdAt: '2024-03-15T00:00:00.000Z',
};

function makeRepo(overrides?: Partial<Repository>) {
  const configStore: Pick<PortfolioConfig, 'governanceEvents' | 'generatedReports'> = {
    governanceEvents: [] as GovernanceEvent[],
    generatedReports: [] as GeneratedReport[],
  };

  const portfolioConfig = {
    get: vi.fn(async () => ({ ...configStore })),
    update: vi.fn(async (patch: Record<string, unknown>) => {
      Object.assign(configStore, patch);
      return { ...configStore };
    }),
  };

  return makeStubRepo({ portfolioConfig, ...overrides } as Partial<Repository>);
}

describe('governance-slice', () => {
  beforeEach(() => {
    useStore.setState({
      portfolioConfig: {
        fundingSources: [],
        governanceStructure: {
          leadershipCommittee: { established: '2023-01-01', coChairs: [] },
          advisoryCouncil: { established: '2023-01-01', memberCount: 0 },
          operationalStaff: [],
        },
        performanceTargets: { deadline: '2031-09-30', metrics: {} },
        quarterlySnapshots: [],
        governanceEvents: [],
        generatedReports: [],
        partnerEcosystem: [],
        investingPartners: [],
        timelineMilestones: [],
        infrastructure: [],
        riskRegister: [],
        stageTemplates: [],
      },
    });
    setRepo(makeRepo());
  });

  it('initial state has empty governance events and reports', () => {
    const state = useStore.getState();
    expect(state.portfolioConfig?.governanceEvents).toEqual([]);
    expect(state.portfolioConfig?.generatedReports).toEqual([]);
  });

  it('loadGovernanceData populates events and reports from portfolioConfig', async () => {
    const repo = makeRepo();
    (repo.portfolioConfig.get as ReturnType<typeof vi.fn>).mockResolvedValue({
      governanceEvents: [BASE_EVENT],
      generatedReports: [BASE_REPORT],
    });
    setRepo(repo);

    await useStore.getState().loadGovernanceData();

    const state = useStore.getState();
    expect(state.portfolioConfig?.governanceEvents).toHaveLength(1);
    expect(state.portfolioConfig?.governanceEvents[0].title).toBe('Board Meeting');
    expect(state.portfolioConfig?.generatedReports).toHaveLength(1);
    expect(state.portfolioConfig?.generatedReports[0].title).toBe('Quarterly Impact Report');
  });

  it('addGovernanceEvent appends event to state and updates portfolioConfig', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_EVENT;
    await useStore.getState().addGovernanceEvent(input);

    const events = useStore.getState().portfolioConfig?.governanceEvents ?? [];
    expect(events).toHaveLength(1);
    expect(events[0].title).toBe('Board Meeting');
    expect(events[0].id).toBeDefined();
    expect(events[0].createdAt).toBeDefined();
  });

  it('updateGovernanceEvent modifies existing event', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_EVENT;
    await useStore.getState().addGovernanceEvent(input);

    const eventId = useStore.getState().portfolioConfig?.governanceEvents[0]?.id ?? '';
    expect(eventId).not.toBe('');
    await useStore.getState().updateGovernanceEvent(eventId, { title: 'Updated Meeting' });

    expect(useStore.getState().portfolioConfig?.governanceEvents[0].title).toBe('Updated Meeting');
  });

  it('deleteGovernanceEvent removes event from state', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_EVENT;
    await useStore.getState().addGovernanceEvent(input);

    const eventId = useStore.getState().portfolioConfig?.governanceEvents[0]?.id ?? '';
    expect(eventId).not.toBe('');
    await useStore.getState().deleteGovernanceEvent(eventId);

    expect(useStore.getState().portfolioConfig?.governanceEvents).toHaveLength(0);
  });

  it('addGeneratedReport appends report to state', async () => {
    const { id: _id, createdAt: _c, ...input } = BASE_REPORT;
    await useStore.getState().addGeneratedReport(input);

    const reports = useStore.getState().portfolioConfig?.generatedReports ?? [];
    expect(reports).toHaveLength(1);
    expect(reports[0].title).toBe('Quarterly Impact Report');
    expect(reports[0].id).toBeDefined();
  });

  it('deleteGeneratedReport removes report from state', async () => {
    const { id: _id, createdAt: _c, ...input } = BASE_REPORT;
    await useStore.getState().addGeneratedReport(input);

    const reportId = useStore.getState().portfolioConfig?.generatedReports[0]?.id ?? '';
    expect(reportId).not.toBe('');
    await useStore.getState().deleteGeneratedReport(reportId);

    expect(useStore.getState().portfolioConfig?.generatedReports).toHaveLength(0);
  });

  it('addGovernanceEvent is no-op when repo fails', async () => {
    const repo = makeRepo();
    (repo.portfolioConfig.update as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('DB error'));
    setRepo(repo);

    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_EVENT;
    await useStore.getState().addGovernanceEvent(input);

    expect(useStore.getState().portfolioConfig?.governanceEvents).toHaveLength(0);
  });
});
