import type { FundingOpportunity } from '@/types/funding-opportunity';
import type { GateDecision } from '@/types/gate-decision';
import type { Idea } from '@/types/idea';
import type { ImpactEntry } from '@/types/impact';
import type { Partner, PortfolioConfig } from '@/types/portfolio';
import type { Project } from '@/types/project';

export interface Repository {
  projects: {
    list(): Promise<Project[]>;
    get(id: string): Promise<Project | null>;
    create(project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project>;
    update(id: string, patch: Partial<Project>): Promise<Project>;
    delete(id: string): Promise<void>;
  };
  ideas: {
    list(): Promise<Idea[]>;
    create(idea: Omit<Idea, 'id' | 'timestamp'>): Promise<Idea>;
    update(id: string, patch: Partial<Idea>): Promise<Idea>;
    delete(id: string): Promise<void>;
  };
  fundingOpportunities: {
    list(): Promise<FundingOpportunity[]>;
    get(id: string): Promise<FundingOpportunity | null>;
    create(opportunity: Omit<FundingOpportunity, 'id' | 'createdAt' | 'updatedAt'>): Promise<FundingOpportunity>;
    update(id: string, patch: Partial<FundingOpportunity>): Promise<FundingOpportunity>;
    delete(id: string): Promise<void>;
  };
  impactEntries: {
    list(): Promise<ImpactEntry[]>;
    create(entry: Omit<ImpactEntry, 'id' | 'createdAt' | 'updatedAt'>): Promise<ImpactEntry>;
    update(id: string, patch: Partial<ImpactEntry>): Promise<ImpactEntry>;
    delete(id: string): Promise<void>;
  };
  gateDecisions: {
    list(): Promise<GateDecision[]>;
    create(decision: Omit<GateDecision, 'id'>): Promise<GateDecision>;
    update(id: string, patch: Partial<GateDecision>): Promise<GateDecision>;
    delete(id: string): Promise<void>;
  };
  partners: {
    list(): Promise<Partner[]>;
    create(partner: Omit<Partner, 'id'>): Promise<Partner>;
    update(id: string, patch: Partial<Partner>): Promise<Partner>;
    delete(id: string): Promise<void>;
  };
  portfolioConfig: {
    get(): Promise<PortfolioConfig>;
    update(patch: Partial<PortfolioConfig>): Promise<PortfolioConfig>;
  };
}
