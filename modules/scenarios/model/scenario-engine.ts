import { isActiveProject, isProductProject } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model';
import type { ScenarioResult, ScenarioDelta } from './scenario';

/**
 * Compute aggregate portfolio metrics for a subset of projects.
 *
 * Portfolio PI = total ECV / total resourcesRemaining, both over the included projects that have an
 * ECV. A Gate 1 or AI-adoption project has no ECV, so no PI: it is left out of the PI, not counted as
 * worth $0. It still counts in totalResources, which it will spend.
 * If FPOM data is present, aggregates ROV and computes a weighted success factor
 * (weighted by absolute ROV so high-magnitude projects drive the composite).
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export function calculateScenarioResult(
  projects: PrismProject[],
  includedIds: string[],
): ScenarioResult {
  const includedSet = new Set(includedIds);
  const included = projects.filter((p) => includedSet.has(p.id));

  const totalEcv = included.reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0);
  const totalResources = included.reduce(
    (sum, p) => sum + p.financials.resourcesRemaining,
    0,
  );
  const withEcv = included.filter((p) => p.financials.ecv !== null);
  const ecvResources = withEcv.reduce((sum, p) => sum + p.financials.resourcesRemaining, 0);
  const portfolioPi = ecvResources === 0 ? null : totalEcv / ecvResources;

  // Innovation type is a product mix: an AI-adoption project has none (S-12).
  const innovationBalance: Record<string, number> = {};
  for (const p of included.filter(isProductProject)) {
    innovationBalance[p.innovationType] =
      (innovationBalance[p.innovationType] ?? 0) + 1;
  }

  // Excluded = all active project IDs not in includedIds
  const excludedProjectIds = projects
    .filter((p) => isActiveProject(p) && !includedSet.has(p.id))
    .map((p) => p.id);

  // FPOM aggregation: ROV sum + weighted success factor (weight = |ROV|), over the projects
  // whose stored pay-off has both.
  const fpom = included.flatMap((p) => {
    const { rov, positiveAreaFraction } = p.financials.fuzzyPayoff ?? {};
    return rov === undefined || positiveAreaFraction === undefined ? [] : [{ rov, positiveAreaFraction }];
  });

  let aggregateRov: number | null = null;
  let weightedSuccessFactor: number | null = null;

  if (fpom.length > 0) {
    aggregateRov = fpom.reduce((sum, { rov }) => sum + rov, 0);

    let weightedSum = 0;
    let totalWeight = 0;
    for (const { rov, positiveAreaFraction } of fpom) {
      const weight = Math.abs(rov);
      weightedSum += positiveAreaFraction * weight;
      totalWeight += weight;
    }
    weightedSuccessFactor = totalWeight === 0 ? null : weightedSum / totalWeight;
  }

  return {
    totalEcv,
    totalResources,
    portfolioPi,
    innovationBalance,
    projectCount: included.length,
    projectsWithoutEcv: included.length - withEcv.length,
    excludedProjectIds,
    aggregateRov,
    weightedSuccessFactor,
  };
}

/** A project the optimizers can value: active, with a finite ECV (so not Gate 1) and remaining cost. */
export type FundableProject = PrismProject & { financials: PrismProject['financials'] & { ecv: number } };

export function isFundable(p: PrismProject): p is FundableProject {
  return (
    isActiveProject(p) &&
    p.financials.ecv !== null &&
    Number.isFinite(p.financials.ecv) &&
    Number.isFinite(p.financials.resourcesRemaining) &&
    p.financials.resourcesRemaining > 0
  );
}

/**
 * Greedy PI-ranked portfolio optimizer.
 *
 * Sorts active projects by PI = ECV / resourcesRemaining descending, then greedily
 * includes projects until the resource constraint is exhausted. After the greedy pass,
 * a fill pass checks remaining projects (in PI order) for any that fit in leftover capacity.
 *
 * NOTE: This is a greedy approximation of 0-1 knapsack and is NOT globally optimal —
 * a project with slightly lower PI but lower cost could unlock more total value.
 * Cooper explicitly recommends PI-ranked greedy as the practical portfolio method.
 *
 * @see Cooper, R.G. & Sommer, A.F. (2023). "Dynamic Portfolio Management for New Product Development." Research-Technology Management, 66(3), 19–31 (rank by PI until resources run out).
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 */
export function optimizePortfolio(
  projects: PrismProject[],
  resourceConstraint: number,
): string[] {
  // Ranked by PI, so projects without an ECV (Gate 1) are not candidates.
  const candidates = projects
    .filter(isFundable)
    .map((p) => ({ id: p.id, pi: p.financials.ecv / p.financials.resourcesRemaining, resources: p.financials.resourcesRemaining }))
    .sort((a, b) => b.pi - a.pi);

  const included: string[] = [];
  const excluded: typeof candidates = [];
  let remaining = resourceConstraint;

  // Greedy pass
  for (const c of candidates) {
    if (c.resources <= remaining) {
      included.push(c.id);
      remaining -= c.resources;
    } else {
      excluded.push(c);
    }
  }

  // Fill pass: check skipped projects in PI order for any that now fit
  for (const c of excluded) {
    if (c.resources <= remaining) {
      included.push(c.id);
      remaining -= c.resources;
    }
  }

  return included;
}

/**
 * Compute field-by-field delta between a baseline and a comparison scenario.
 *
 * deltaPi is null when either portfolio PI is null (zero-resource portfolio).
 * deltaRov is null when either aggregate ROV is null (no FPOM data).
 */
export function compareScenarios(
  baseline: ScenarioResult,
  scenario: ScenarioResult,
): ScenarioDelta {
  const deltaPi =
    baseline.portfolioPi === null || scenario.portfolioPi === null
      ? null
      : scenario.portfolioPi - baseline.portfolioPi;

  const deltaRov =
    baseline.aggregateRov === null || scenario.aggregateRov === null
      ? null
      : scenario.aggregateRov - baseline.aggregateRov;

  return {
    deltaEcv: scenario.totalEcv - baseline.totalEcv,
    deltaPi,
    deltaProjectCount: scenario.projectCount - baseline.projectCount,
    deltaResources: scenario.totalResources - baseline.totalResources,
    deltaRov,
  };
}
