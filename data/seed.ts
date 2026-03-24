import { seedPortfolioConfig } from './seed-portfolio-config';
import { seedProjects } from './seed-projects';

export const SEED_DATA = {
  projects: seedProjects,
  ideas: [],
  fundingOpportunities: [],
  impactEntries: [],
  gateDecisions: [],
  partners: seedPortfolioConfig.partnerEcosystem,
  portfolioConfig: seedPortfolioConfig,
};
