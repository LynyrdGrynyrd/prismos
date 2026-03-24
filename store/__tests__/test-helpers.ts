import { vi } from 'vitest';
import type { Repository } from '@/repo/types';

function makeStubCollection() {
  return {
    list: vi.fn(async () => []),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
}

export function makeStubRepo(overrides?: Partial<Repository>): Repository {
  const base = {
    projects: { ...makeStubCollection(), get: vi.fn() },
    ideas: makeStubCollection(),
    fundingOpportunities: { ...makeStubCollection(), get: vi.fn() },
    impactEntries: makeStubCollection(),
    costShareEntries: makeStubCollection(),
    gateDecisions: makeStubCollection(),
    membershipRecords: makeStubCollection(),
    revenueEntries: makeStubCollection(),
    workforcePlacements: makeStubCollection(),
    ipDisclosures: makeStubCollection(),
    regionalAssets: makeStubCollection(),
    partners: makeStubCollection(),
    portfolioConfig: { get: vi.fn(async () => ({})), update: vi.fn() },
  } as unknown as Repository;

  return overrides ? { ...base, ...overrides } : base;
}
