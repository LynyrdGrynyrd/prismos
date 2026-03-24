import { z } from 'zod';
import { FundingOpportunity, FundingOpportunitySchema } from '@/types/funding-opportunity';
import { GateDecision, GateDecisionSchema } from '@/types/gate-decision';
import { Idea, IdeaSchema } from '@/types/idea';
import { ImpactEntry, ImpactEntrySchema } from '@/types/impact';
import { Partner, PartnerSchema, PortfolioConfig, PortfolioConfigSchema } from '@/types/portfolio';
import { Project, ProjectSchema } from '@/types/project';
import type { Repository } from './types';

const KEYS = {
  projects: 'prismos-projects',
  ideas: 'prismos-ideas',
  fundingOpportunities: 'prismos-funding-opps',
  impactEntries: 'prismos-impact',
  gateDecisions: 'prismos-gate-decisions',
  partners: 'prismos-partners',
  portfolioConfig: 'prismos-portfolio-config',
} as const;

function readFromStorage<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);

    if (!raw) {
      return fallback;
    }

    const parsed = JSON.parse(raw);
    const result = schema.safeParse(parsed);

    if (result.success) {
      return result.data;
    }

    console.warn(`Validation failed for ${key}, using fallback instead.`, result.error.issues);
    return fallback;
  } catch (error) {
    console.warn(`Failed to read ${key} from localStorage, using fallback instead.`, error);
    return fallback;
  }
}

function writeToStorage<T>(key: string, data: T, schema: z.ZodType<T>): void {
  if (typeof window === 'undefined') {
    return;
  }

  const result = schema.safeParse(data);

  if (!result.success) {
    console.error(`Validation failed on write for ${key}.`, result.error.issues);
    throw new Error(`Cannot write invalid data to ${key}`);
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(result.data));
  } catch (error) {
    console.error(`Failed to write ${key} to localStorage.`, error);
    throw error;
  }
}

type TimestampConfig =
  | { mode: 'createdAt-updatedAt' }
  | { mode: 'timestamp' }
  | { mode: 'none' };

function createEntityCollection<T extends { id: string }>(
  key: string,
  schema: z.ZodType<T[]>,
  seedData: T[],
  cache: { data?: T[] },
  timestamps: TimestampConfig,
) {
  return {
    async list(): Promise<T[]> {
      const data = cache.data ?? readFromStorage(key, schema, seedData);
      cache.data = data;
      return data;
    },
    async create(input: Record<string, unknown>): Promise<T> {
      const now = new Date().toISOString();
      let entity: T;
      if (timestamps.mode === 'createdAt-updatedAt') {
        entity = { ...input, id: crypto.randomUUID(), createdAt: now, updatedAt: now } as unknown as T;
      } else if (timestamps.mode === 'timestamp') {
        entity = { ...input, id: crypto.randomUUID(), timestamp: now } as unknown as T;
      } else {
        entity = { ...input, id: crypto.randomUUID() } as unknown as T;
      }
      const data = await this.list();
      data.push(entity);
      writeToStorage(key, data, schema);
      cache.data = data;
      return entity;
    },
    async update(id: string, patch: Partial<T>): Promise<T> {
      const data = await this.list();
      const index = data.findIndex((item) => item.id === id);
      if (index === -1) throw new Error(`Entity with id ${id} not found in ${key}`);
      if (timestamps.mode === 'createdAt-updatedAt') {
        data[index] = { ...data[index], ...patch, updatedAt: new Date().toISOString() };
      } else {
        data[index] = { ...data[index], ...patch };
      }
      writeToStorage(key, data, schema);
      cache.data = data;
      return data[index];
    },
    async delete(id: string): Promise<void> {
      const data = await this.list();
      const filtered = data.filter((item) => item.id !== id);
      writeToStorage(key, filtered, schema);
      cache.data = filtered;
    },
  };
}

export function createLocalStorageRepo(seedData: {
  projects: Project[];
  ideas: Idea[];
  fundingOpportunities: FundingOpportunity[];
  impactEntries: ImpactEntry[];
  gateDecisions: GateDecision[];
  partners: Partner[];
  portfolioConfig: PortfolioConfig;
}): Repository {
  const projectListSchema: z.ZodType<Project[]> = z.array(ProjectSchema);
  const ideaListSchema: z.ZodType<Idea[]> = z.array(IdeaSchema);
  const fundingOpportunityListSchema: z.ZodType<FundingOpportunity[]> = z.array(FundingOpportunitySchema);
  const impactEntryListSchema: z.ZodType<ImpactEntry[]> = z.array(ImpactEntrySchema);
  const gateDecisionListSchema: z.ZodType<GateDecision[]> = z.array(GateDecisionSchema);
  const partnerListSchema: z.ZodType<Partner[]> = z.array(PartnerSchema);

  const projectCache: { data?: Project[] } = {};
  const ideaCache: { data?: Idea[] } = {};
  const fundingOpportunityCache: { data?: FundingOpportunity[] } = {};
  const impactEntryCache: { data?: ImpactEntry[] } = {};
  const gateDecisionCache: { data?: GateDecision[] } = {};
  const partnerCache: { data?: Partner[] } = {};
  const portfolioConfigCache: { data?: PortfolioConfig } = {};

  return {
    projects: {
      ...createEntityCollection(KEYS.projects, projectListSchema, seedData.projects, projectCache, { mode: 'createdAt-updatedAt' }),
      async get(id: string) {
        const projects = await this.list();
        return projects.find((p) => p.id === id) ?? null;
      },
    },
    ideas: {
      ...createEntityCollection(KEYS.ideas, ideaListSchema, seedData.ideas, ideaCache, { mode: 'timestamp' }),
    },
    fundingOpportunities: {
      ...createEntityCollection(KEYS.fundingOpportunities, fundingOpportunityListSchema, seedData.fundingOpportunities, fundingOpportunityCache, { mode: 'createdAt-updatedAt' }),
      async get(id: string) {
        const opportunities = await this.list();
        return opportunities.find((o) => o.id === id) ?? null;
      },
    },
    impactEntries: {
      ...createEntityCollection(KEYS.impactEntries, impactEntryListSchema, seedData.impactEntries, impactEntryCache, { mode: 'createdAt-updatedAt' }),
    },
    gateDecisions: {
      ...createEntityCollection(KEYS.gateDecisions, gateDecisionListSchema, seedData.gateDecisions, gateDecisionCache, { mode: 'none' }),
    },
    partners: {
      ...createEntityCollection(KEYS.partners, partnerListSchema, seedData.partners, partnerCache, { mode: 'none' }),
    },
    portfolioConfig: {
      async get() {
        const portfolioConfig = portfolioConfigCache.data ?? readFromStorage(
          KEYS.portfolioConfig,
          PortfolioConfigSchema,
          seedData.portfolioConfig,
        );

        portfolioConfigCache.data = portfolioConfig;
        return portfolioConfig;
      },
      async update(patch) {
        const config = await this.get();
        const updatedConfig = {
          ...config,
          ...patch,
        };

        writeToStorage(KEYS.portfolioConfig, updatedConfig, PortfolioConfigSchema);
        portfolioConfigCache.data = updatedConfig;

        return updatedConfig;
      },
    },
  };
}
