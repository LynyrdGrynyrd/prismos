import type { FundingOpportunity } from '@/types/funding-opportunity';
import type { GateDecision } from '@/types/gate-decision';
import type { Idea } from '@/types/idea';
import type { ImpactEntry } from '@/types/impact';
import type { Partner, PortfolioConfig } from '@/types/portfolio';
import type { Project } from '@/types/project';
import type { Repository } from './types';
import {
  tursoCreate,
  tursoDelete,
  tursoGet,
  tursoList,
  tursoPortfolioConfigGet,
  tursoPortfolioConfigUpdate,
  tursoUpdate,
} from './turso-actions';

function collection<T>(name: string) {
  return {
    list: () => tursoList(name) as Promise<T[]>,
    create: (input: Record<string, unknown>) => tursoCreate(name, input) as Promise<T>,
    update: (id: string, patch: Partial<T>) => tursoUpdate(name, id, patch as Record<string, unknown>) as Promise<T>,
    delete: (id: string) => tursoDelete(name, id),
  };
}

function collectionWithGet<T>(name: string) {
  return {
    ...collection<T>(name),
    get: (id: string) => tursoGet(name, id) as Promise<T | null>,
  };
}

export function createTursoRepo(): Repository {
  return {
    projects: {
      ...collectionWithGet<Project>('projects'),
      create: (input) => tursoCreate('projects', input as Record<string, unknown>) as Promise<Project>,
      update: (id, patch) => tursoUpdate('projects', id, patch as Record<string, unknown>) as Promise<Project>,
    },
    ideas: {
      ...collection<Idea>('ideas'),
      create: (input) => tursoCreate('ideas', input as Record<string, unknown>) as Promise<Idea>,
      update: (id, patch) => tursoUpdate('ideas', id, patch as Record<string, unknown>) as Promise<Idea>,
    },
    fundingOpportunities: {
      ...collectionWithGet<FundingOpportunity>('fundingOpportunities'),
      create: (input) => tursoCreate('fundingOpportunities', input as Record<string, unknown>) as Promise<FundingOpportunity>,
      update: (id, patch) => tursoUpdate('fundingOpportunities', id, patch as Record<string, unknown>) as Promise<FundingOpportunity>,
    },
    impactEntries: {
      ...collection<ImpactEntry>('impactEntries'),
      create: (input) => tursoCreate('impactEntries', input as Record<string, unknown>) as Promise<ImpactEntry>,
      update: (id, patch) => tursoUpdate('impactEntries', id, patch as Record<string, unknown>) as Promise<ImpactEntry>,
    },
    gateDecisions: {
      ...collection<GateDecision>('gateDecisions'),
      create: (input) => tursoCreate('gateDecisions', input as Record<string, unknown>) as Promise<GateDecision>,
      update: (id, patch) => tursoUpdate('gateDecisions', id, patch as Record<string, unknown>) as Promise<GateDecision>,
    },
    partners: {
      ...collection<Partner>('partners'),
      create: (input) => tursoCreate('partners', input as Record<string, unknown>) as Promise<Partner>,
      update: (id, patch) => tursoUpdate('partners', id, patch as Record<string, unknown>) as Promise<Partner>,
    },
    portfolioConfig: {
      get: async () => {
        const result = await tursoPortfolioConfigGet();
        if (!result) throw new Error('portfolioConfig singleton not found');
        return result as PortfolioConfig;
      },
      update: (patch) => tursoPortfolioConfigUpdate(patch as Record<string, unknown>) as Promise<PortfolioConfig>,
    },
  };
}
