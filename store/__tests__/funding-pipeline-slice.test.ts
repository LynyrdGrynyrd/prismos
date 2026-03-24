import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '../index';
import { setRepo } from '../repo-ref';
import { makeStubRepo } from './test-helpers';
import type { FundingOpportunity } from '@/types/funding-opportunity';

const BASE_OPPORTUNITY: FundingOpportunity = {
  id: 'opp-1',
  title: 'DOE Advanced Materials Grant',
  agency: 'Department of Energy',
  amount: 500_000,
  stage: 'researching',
  awardProbability: 40,
  projectIds: [],
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
};

function makeRepo() {
  const store: FundingOpportunity[] = [];

  const fundingOpportunities = {
    list: vi.fn(async () => [...store]),
    get: vi.fn(async (id: string) => store.find((o) => o.id === id) ?? null),
    create: vi.fn(async (input: Omit<FundingOpportunity, 'id' | 'createdAt' | 'updatedAt'>) => {
      const opp: FundingOpportunity = {
        ...input,
        id: `opp-${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      store.push(opp);
      return opp;
    }),
    update: vi.fn(async (id: string, patch: Partial<FundingOpportunity>) => {
      const index = store.findIndex((o) => o.id === id);
      if (index === -1) throw new Error(`Opportunity ${id} not found`);
      store[index] = { ...store[index], ...patch, updatedAt: new Date().toISOString() };
      return store[index];
    }),
    delete: vi.fn(async (id: string) => {
      const index = store.findIndex((o) => o.id === id);
      if (index !== -1) store.splice(index, 1);
    }),
  };

  return makeStubRepo({ fundingOpportunities });
}

describe('funding-pipeline-slice', () => {
  beforeEach(() => {
    useStore.setState({ fundingOpportunities: [] });
    setRepo(makeRepo());
  });

  it('initial state is empty array', () => {
    expect(useStore.getState().fundingOpportunities).toEqual([]);
  });

  it('loads funding opportunities from repo', async () => {
    const repo = makeRepo();
    (repo.fundingOpportunities.list as ReturnType<typeof vi.fn>).mockResolvedValue([BASE_OPPORTUNITY]);
    setRepo(repo);

    await useStore.getState().loadFundingOpportunities();

    expect(useStore.getState().fundingOpportunities).toHaveLength(1);
    expect(useStore.getState().fundingOpportunities[0].title).toBe('DOE Advanced Materials Grant');
  });

  it('adds a funding opportunity', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_OPPORTUNITY;
    await useStore.getState().addFundingOpportunity(input);

    const opps = useStore.getState().fundingOpportunities;
    expect(opps).toHaveLength(1);
    expect(opps[0].title).toBe('DOE Advanced Materials Grant');
    expect(opps[0].id).toBeDefined();
  });

  it('updates a funding opportunity', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_OPPORTUNITY;
    await useStore.getState().addFundingOpportunity(input);

    const id = useStore.getState().fundingOpportunities[0].id;
    await useStore.getState().updateFundingOpportunity(id, { awardProbability: 70 });

    expect(useStore.getState().fundingOpportunities[0].awardProbability).toBe(70);
  });

  it('deletes a funding opportunity', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_OPPORTUNITY;
    await useStore.getState().addFundingOpportunity(input);

    const id = useStore.getState().fundingOpportunities[0].id;
    await useStore.getState().deleteFundingOpportunity(id);

    expect(useStore.getState().fundingOpportunities).toHaveLength(0);
  });

  it('advances funding stage', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_OPPORTUNITY;
    await useStore.getState().addFundingOpportunity(input);

    const id = useStore.getState().fundingOpportunities[0].id;
    await useStore.getState().advanceFundingStage(id, 'writing');

    expect(useStore.getState().fundingOpportunities[0].stage).toBe('writing');
  });

  it('advances funding stage to awarded', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_OPPORTUNITY;
    await useStore.getState().addFundingOpportunity(input);

    const id = useStore.getState().fundingOpportunities[0].id;
    await useStore.getState().advanceFundingStage(id, 'awarded');

    expect(useStore.getState().fundingOpportunities[0].stage).toBe('awarded');
  });

  it('weightedPipelineValue computes sum of amount * probability for open stages', async () => {
    // Add two open-stage opportunities
    await useStore.getState().addFundingOpportunity({
      ...BASE_OPPORTUNITY,
      amount: 500_000,
      awardProbability: 40,
      stage: 'researching',
    });
    await useStore.getState().addFundingOpportunity({
      ...BASE_OPPORTUNITY,
      amount: 1_000_000,
      awardProbability: 60,
      stage: 'writing',
    });

    // 500,000 * 0.40 + 1,000,000 * 0.60 = 200,000 + 600,000 = 800,000
    expect(useStore.getState().weightedPipelineValue()).toBe(800_000);
  });

  it('weightedPipelineValue excludes awarded and declined stages', async () => {
    await useStore.getState().addFundingOpportunity({
      ...BASE_OPPORTUNITY,
      amount: 500_000,
      awardProbability: 100,
      stage: 'awarded',
    });
    await useStore.getState().addFundingOpportunity({
      ...BASE_OPPORTUNITY,
      amount: 500_000,
      awardProbability: 100,
      stage: 'declined',
    });
    await useStore.getState().addFundingOpportunity({
      ...BASE_OPPORTUNITY,
      amount: 200_000,
      awardProbability: 50,
      stage: 'shortlisted',
    });

    // Only shortlisted: 200,000 * 0.50 = 100,000
    expect(useStore.getState().weightedPipelineValue()).toBe(100_000);
  });

  it('weightedPipelineValue returns 0 when no open opportunities', () => {
    expect(useStore.getState().weightedPipelineValue()).toBe(0);
  });

  it('does not add opportunity when repo fails', async () => {
    const repo = makeRepo();
    (repo.fundingOpportunities.create as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('DB error'));
    setRepo(repo);

    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_OPPORTUNITY;
    await useStore.getState().addFundingOpportunity(input);

    expect(useStore.getState().fundingOpportunities).toHaveLength(0);
  });
});
