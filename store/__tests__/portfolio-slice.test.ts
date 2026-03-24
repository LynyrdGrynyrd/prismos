import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '../index';
import { setRepo } from '../repo-ref';
import { makeStubRepo } from './test-helpers';
import type { Repository } from '@/repo/types';
import type { PortfolioConfig } from '@/types/portfolio';

const BASE_CONFIG = {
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
} satisfies PortfolioConfig;

function buildRepo() {
  let configStore: PortfolioConfig = { ...BASE_CONFIG };

  const portfolioConfig = {
    get: vi.fn(async () => ({ ...configStore })),
    update: vi.fn(async (patch: Partial<PortfolioConfig>) => {
      configStore = { ...configStore, ...patch };
      return { ...configStore };
    }),
  };

  return makeStubRepo({ portfolioConfig } as Partial<Repository>);
}

describe('portfolio-slice', () => {
  beforeEach(() => {
    useStore.setState({ portfolioConfig: null });
    setRepo(buildRepo());
  });

  it('initial state is null', () => {
    expect(useStore.getState().portfolioConfig).toBeNull();
  });

  it('loadPortfolioConfig populates portfolioConfig from repo', async () => {
    await useStore.getState().loadPortfolioConfig();

    const config = useStore.getState().portfolioConfig;
    expect(config).not.toBeNull();
    expect(config?.performanceTargets.deadline).toBe('2031-09-30');
  });

  it('updatePortfolioConfig merges patch into state', async () => {
    await useStore.getState().loadPortfolioConfig();
    await useStore.getState().updatePortfolioConfig({
      performanceTargets: { deadline: '2032-12-31', metrics: { jobsCreated: 3000 } },
    });

    const config = useStore.getState().portfolioConfig;
    expect(config?.performanceTargets.deadline).toBe('2032-12-31');
    expect(config?.performanceTargets.metrics.jobsCreated).toBe(3000);
  });

  it('loadPortfolioConfig is no-op when repo fails', async () => {
    const repo = buildRepo();
    (repo.portfolioConfig.get as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('DB error'));
    setRepo(repo);

    await useStore.getState().loadPortfolioConfig();

    expect(useStore.getState().portfolioConfig).toBeNull();
  });

  it('updatePortfolioConfig preserves other fields', async () => {
    const repo = buildRepo();
    const configWithData: PortfolioConfig = {
      ...BASE_CONFIG,
      fundingSources: [{ id: 'fs-1', name: 'Federal Grant', source: 'EDA', totalAmount: 5000000, status: 'active' }],
    };
    (repo.portfolioConfig.get as ReturnType<typeof vi.fn>).mockResolvedValue(configWithData);
    (repo.portfolioConfig.update as ReturnType<typeof vi.fn>).mockImplementation(async (patch: Partial<PortfolioConfig>) => ({
      ...configWithData,
      ...patch,
    }));
    setRepo(repo);

    await useStore.getState().loadPortfolioConfig();
    await useStore.getState().updatePortfolioConfig({
      performanceTargets: { deadline: '2032-12-31', metrics: {} },
    });

    const config = useStore.getState().portfolioConfig;
    expect(config?.performanceTargets.deadline).toBe('2032-12-31');
    expect(config?.fundingSources).toHaveLength(1);
  });
});
