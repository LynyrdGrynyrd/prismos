import { isActiveProject, isProductProject } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model';
import type { ScenarioDecision, ScenarioResult, ScenarioDelta } from './scenario';

/**
 * Compute aggregate portfolio metrics for a subset of the active projects: a project killed or
 * completed since a scenario was saved counts for nothing in it.
 *
 * Portfolio PI = total ECV / total resourcesRemaining, both over the included projects that have an
 * ECV and count their resources in dollars. A Gate 1 or AI-adoption project has no ECV, so no PI: it
 * is left out of the PI, not counted as worth $0. It still counts in totalResources, which it will
 * spend. A project counted in person-days is left out of both: dollars and days don't add.
 * If fuzzy pay-offs are stored, sums their option values and takes the mean of their success factors,
 * each project counting once, so a hopeless one pulls it down.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export function calculateScenarioResult(
  projects: PrismProject[],
  includedIds: string[],
): ScenarioResult {
  const includedSet = new Set(includedIds);
  const included = projects.filter((p) => isActiveProject(p) && includedSet.has(p.id));

  const totalEcv = included.reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0);
  const inDollars = included.filter(countsDollars);
  const totalResources = inDollars.reduce((sum, p) => sum + p.financials.resourcesRemaining, 0);
  const withEcv = included.filter((p) => p.financials.ecv !== null);
  // Both sides over the same projects: an ECV whose cost is in person-days has no dollars to divide by.
  const comparable = inDollars.filter((p) => p.financials.ecv !== null);
  const comparableEcv = comparable.reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0);
  const comparableResources = comparable.reduce((sum, p) => sum + p.financials.resourcesRemaining, 0);
  const portfolioPi = comparableResources === 0 ? null : comparableEcv / comparableResources;

  // Innovation type is a product mix: an AI-adoption project has none (S-12).
  const innovationBalance: Record<string, number> = {};
  for (const p of included.filter(isProductProject)) {
    innovationBalance[p.innovationType] =
      (innovationBalance[p.innovationType] ?? 0) + 1;
  }

  // Over the projects whose stored pay-off has both.
  const fpom = included.flatMap((p) => {
    const { rov, positiveAreaFraction } = p.financials.fuzzyPayoff ?? {};
    return rov === undefined || positiveAreaFraction === undefined ? [] : [{ rov, positiveAreaFraction }];
  });

  const aggregateRov = fpom.length === 0 ? null : fpom.reduce((sum, { rov }) => sum + rov, 0);
  const meanSuccessFactor =
    fpom.length === 0 ? null : fpom.reduce((sum, { positiveAreaFraction }) => sum + positiveAreaFraction, 0) / fpom.length;

  return {
    totalEcv,
    totalResources,
    portfolioPi,
    innovationBalance,
    projectCount: included.length,
    projectsWithoutEcv: included.length - withEcv.length,
    projectsInPersonDays: included.length - inDollars.length,
    projectsWithPayoff: fpom.length,
    aggregateRov,
    meanSuccessFactor,
  };
}

/** Resources counted in dollars, so a budget in dollars can pay for them and one PI ranks against another. */
export function countsDollars({ financials }: Pick<PrismProject, 'financials'>): boolean {
  return financials.resourcesRemainingUnit === 'dollars';
}

/**
 * A project the optimizers may fund: active, worth more than $0 from here (so not at Gate 1), with its
 * remaining cost in dollars. A project that loses value on average is never funded, however much of
 * the budget is left; one with nothing left to spend costs the budget nothing.
 */
export type FundableProject = PrismProject & { financials: PrismProject['financials'] & { ecv: number } };

export function isFundable(p: PrismProject): p is FundableProject {
  return (
    isActiveProject(p) &&
    countsDollars(p) &&
    p.financials.ecv !== null &&
    Number.isFinite(p.financials.ecv) &&
    p.financials.ecv > 0
  );
}

/** Why the optimizers leave a project out. */
export type LeftOutReason = 'person-days' | 'no-ecv' | 'no-gain' | 'budget';

/** The reason a project was not funded: what rules it out at any budget first, then the budget. */
export function leftOutReason({ financials }: Pick<PrismProject, 'financials'>): LeftOutReason {
  if (!countsDollars({ financials })) return 'person-days';
  if (financials.ecv === null) return 'no-ecv';
  return financials.ecv > 0 ? 'budget' : 'no-gain';
}

/**
 * The decisions a selection asks for, project by project: fund the ones in it, hold the rest. The
 * ones that change where a project stands come first.
 */
export function scenarioDecisions(projects: readonly PrismProject[], includedIds: readonly string[]): ScenarioDecision[] {
  const included = new Set(includedIds);
  return projects
    .filter(isActiveProject)
    .map((project): ScenarioDecision => {
      const decision = included.has(project.id) ? 'fund' : 'hold';
      const onHold = project.status === 'on-hold';
      return { project, decision, changes: decision === 'fund' ? onHold : !onHold };
    })
    .toSorted((a, b) => Number(b.changes) - Number(a.changes));
}

/**
 * Greedy PI-ranked portfolio optimizer.
 *
 * Sorts the fundable projects by PI = ECV / resourcesRemaining descending (one with nothing left to
 * spend first), then greedily
 * includes each that still fits the budget.
 *
 * NOTE: This is a greedy approximation of 0-1 knapsack and is NOT globally optimal —
 * a project with slightly lower PI but lower cost could unlock more total value.
 * Cooper explicitly recommends PI-ranked greedy as the practical portfolio method.
 *
 * @see Cooper, R.G. & Sommer, A.F. (2023). "Dynamic Portfolio Management for New Product Development." Research-Technology Management, 66(3), 19–31 (rank by PI until resources run out).
 */
export function optimizePortfolio(
  projects: PrismProject[],
  resourceConstraint: number,
): string[] {
  const candidates = projects
    .filter(isFundable)
    .map((p) => ({ id: p.id, pi: p.financials.ecv / p.financials.resourcesRemaining, resources: p.financials.resourcesRemaining }))
    .sort((a, b) => (a.pi === b.pi ? 0 : b.pi - a.pi)); // two projects at Infinity stay in order

  const included: string[] = [];
  let remaining = resourceConstraint;
  for (const c of candidates) {
    // One too big for what is left is passed over, and the next in PI order gets its chance.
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
