import type { FundingOpportunity } from '@/types/funding-opportunity';
import type { Idea } from '@/types/idea';
import type { ImpactEntry } from '@/types/impact';
import type { PortfolioConfig, QuarterlySnapshot } from '@/types/portfolio';
import type { Project } from '@/types/project';
import { aggregateImpactByTarget } from '@/lib/impact-utils';

export function currentQuarterKey(date = new Date()) {
  const quarter = Math.floor(date.getMonth() / 3) + 1;
  return `${date.getFullYear()}-Q${quarter}`;
}

export function buildQuarterlySnapshot({
  quarter,
  projects,
  ideas,
  impactEntries,
  fundingOpportunities,
  portfolioConfig,
  weightedPipelineValue,
  capturedAt = new Date().toISOString(),
}: {
  quarter: string;
  projects: Project[];
  ideas: Idea[];
  impactEntries: ImpactEntry[];
  fundingOpportunities: FundingOpportunity[];
  portfolioConfig: PortfolioConfig;
  weightedPipelineValue: number;
  capturedAt?: string;
}): QuarterlySnapshot {
  const projectCounts = projects.reduce<Record<string, number>>((accumulator, project) => {
    accumulator[project.stageId] = (accumulator[project.stageId] ?? 0) + 1;
    return accumulator;
  }, {});

  const projectsByStatus = projects.reduce(
    (accumulator, project) => {
      accumulator[project.status] += 1;
      return accumulator;
    },
    { active: 0, paused: 0, pivoted: 0, closed: 0 },
  );

  const sectorDistribution = projects.reduce<Record<string, number>>((accumulator, project) => {
    accumulator[project.sector] = (accumulator[project.sector] ?? 0) + 1;
    return accumulator;
  }, {});

  const totalFunding = portfolioConfig.fundingSources.reduce((sum, source) => sum + source.totalAmount, 0);
  const fundingBySource = portfolioConfig.fundingSources.reduce<Record<string, number>>((accumulator, source) => {
    accumulator[source.name] = source.totalAmount;
    return accumulator;
  }, {});

  const kpiProgress = aggregateImpactByTarget(impactEntries);

  const riskSummary = portfolioConfig.riskRegister.reduce(
    (accumulator, risk) => {
      const score = risk.likelihood * risk.impact;
      if (score >= 15) accumulator.high += 1;
      else if (score >= 8) accumulator.medium += 1;
      else accumulator.low += 1;
      return accumulator;
    },
    { high: 0, medium: 0, low: 0 },
  );

  const partnerHealth = portfolioConfig.partnerEcosystem.reduce(
    (accumulator, partner) => {
      const status = partner.health?.override?.status ?? partner.health?.computed ?? 'green';
      accumulator[status] += 1;
      return accumulator;
    },
    { green: 0, yellow: 0, red: 0 },
  );

  const ideasCount = ideas.reduce(
    (accumulator, idea) => {
      if (idea.status === 'promoted') accumulator.promoted += 1;
      else if (idea.status === 'declined') accumulator.declined += 1;
      else accumulator.submitted += 1;
      return accumulator;
    },
    { submitted: 0, promoted: 0, declined: 0 },
  );

  return {
    id: `snapshot-${capturedAt}`,
    quarter,
    capturedAt,
    projectCounts,
    projectsByStatus,
    sectorDistribution,
    totalFunding,
    fundingBySource,
    kpiProgress,
    riskSummary,
    partnerHealth,
    ideasCount,
    pipelineValue: weightedPipelineValue,
  };
}

export { aggregateImpactByTarget } from '@/lib/impact-utils';
