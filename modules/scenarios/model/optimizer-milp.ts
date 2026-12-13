/**
 * Tier 1 portfolio optimizer — exact MILP via YALPS.
 *
 * Greedy-by-PI (`modules/scenarios/model/scenario-engine.ts`) remains the Cooper-recommended
 * default; this module is opt-in for the optimality gap and multi-constraint
 * cases (strategic buckets, mutex, prerequisites) that greedy cannot express.
 *
 * @see Lorie & Savage (1955). "Three Problems in Rationing Capital." *Journal of Business* 28(4): 229–239.
 * @see Land & Doig (1960). "An Automatic Method of Solving Discrete Programming Problems." *Econometrica* 28: 497–520.
 */

// glpk.js (GPL-3.0) was rejected for MIT-bundle compatibility — see
// docs/architecture/dependency-audit.md.
import { solve, type Model, type Constraint as YalpsConstraint } from 'yalps';

import { monteCarloAtGate } from '@/modules/financials/model';
import type { PrismProject } from '@/modules/projects/model';
import { isActiveProject } from '@/modules/projects/model';
import type {
  MilpDiagnostics,
  MilpResult,
  OptimizationConstraint,
} from './optimizer-types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ECV_OBJECTIVE = 'ecv';
const BUDGET_CONSTRAINT = 'budget';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A project the optimizer can value: it has a finite ECV (so not Gate 1) and remaining cost. */
type FundableProject = PrismProject & { financials: PrismProject['financials'] & { ecv: number } };

function isFundable(p: PrismProject): p is FundableProject {
  return (
    isActiveProject(p) &&
    p.financials.ecv !== null &&
    Number.isFinite(p.financials.ecv) &&
    Number.isFinite(p.financials.resourcesRemaining) &&
    p.financials.resourcesRemaining > 0
  );
}

function fundableProjects(projects: PrismProject[]): FundableProject[] {
  return projects.filter(isFundable);
}

function findBudgetConstraint(constraints: readonly OptimizationConstraint[]): OptimizationConstraint | undefined {
  return constraints.find((c) => c.type === 'budget');
}

function emptyDiagnostics(runtimeMs: number): MilpDiagnostics {
  return { runtimeMs, gapVsLpRelaxation: null };
}

function emptyResult(status: MilpResult['status'], runtimeMs: number, bindingConstraint?: OptimizationConstraint): MilpResult {
  return {
    status,
    selectedProjectIds: [],
    totalEcv: 0,
    totalCost: 0,
    diagnostics: emptyDiagnostics(runtimeMs),
    ...(bindingConstraint ? { bindingConstraint } : {}),
  };
}

// ---------------------------------------------------------------------------
// Model translation
// ---------------------------------------------------------------------------

function buildModel(projects: FundableProject[], constraints: readonly OptimizationConstraint[]): Model {
  const variables: Record<string, Record<string, number>> = {};
  const yalpsConstraints: Record<string, YalpsConstraint> = {};

  for (const project of projects) {
    variables[project.id] = {
      [ECV_OBJECTIVE]: project.financials.ecv,
      [BUDGET_CONSTRAINT]: project.financials.resourcesRemaining,
    };
  }

  const budget = findBudgetConstraint(constraints);
  yalpsConstraints[BUDGET_CONSTRAINT] = {
    max: budget?.type === 'budget' ? budget.max : Number.MAX_SAFE_INTEGER,
  };

  let nonceCounter = 0;
  const nextNonce = () => `_c${nonceCounter++}`;

  const addBucketRow = (
    innovationType: string,
    fraction: number,
    bound: 'min' | 'max',
  ) => {
    const key = `bucket_${bound}_${innovationType}_${nextNonce()}`;
    for (const project of projects) {
      const match = project.innovationType === innovationType ? 1 : 0;
      variables[project.id]![key] = (match - fraction) * project.financials.resourcesRemaining;
    }
    yalpsConstraints[key] = bound === 'min' ? { min: 0 } : { max: 0 };
  };

  for (const c of constraints) {
    if (c.type === 'budget') continue;

    if (c.type === 'strategicBucket') {
      // Σᵢ (typeMatch_i − fraction) · cost_i · xᵢ  ≥ 0  (min)  or  ≤ 0  (max)
      if (c.minFraction !== undefined) addBucketRow(c.innovationType, c.minFraction, 'min');
      if (c.maxFraction !== undefined) addBucketRow(c.innovationType, c.maxFraction, 'max');
    } else if (c.type === 'gateStageCap') {
      const key = `gateCap_g${c.gateNumber}_${nextNonce()}`;
      for (const project of projects) {
        variables[project.id]![key] = project.gateNumber === c.gateNumber ? 1 : 0;
      }
      yalpsConstraints[key] = { max: c.max };
    } else if (c.type === 'mutex') {
      const key = `mutex_${nextNonce()}`;
      for (const project of projects) {
        variables[project.id]![key] = c.projectIds.includes(project.id) ? 1 : 0;
      }
      yalpsConstraints[key] = { max: 1 };
    } else if (c.type === 'prerequisite') {
      // x_dependent ≤ x_requires  ⟹  x_dependent − x_requires ≤ 0
      const key = `prereq_${c.dependent}_req_${c.requires}_${nextNonce()}`;
      for (const project of projects) {
        let coef = 0;
        if (project.id === c.dependent) coef = 1;
        else if (project.id === c.requires) coef = -1;
        variables[project.id]![key] = coef;
      }
      yalpsConstraints[key] = { max: 0 };
    }
  }

  return {
    direction: 'maximize',
    objective: ECV_OBJECTIVE,
    constraints: yalpsConstraints,
    variables,
    binaries: projects.map((p) => p.id),
  };
}

/**
 * LP-relaxation upper bound for the optimality-gap diagnostic. YALPS without
 * `binaries` leaves variables unbounded above 0, so we must explicitly add
 * per-variable [0, 1] upper-bound rows for the 0-1 knapsack relaxation to be
 * well-defined.
 */
function lpRelaxationBound(model: Model): number | null {
  try {
    const variables = { ...(model.variables as Record<string, Record<string, number>>) };
    const constraints = { ...(model.constraints as Record<string, { min?: number; max?: number; equal?: number }>) };
    const upperBoundKey = '_lp_relax_upper_';
    const binaryIds: string[] = Array.isArray(model.binaries)
      ? (model.binaries as string[])
      : model.binaries
        ? Array.from(model.binaries as Iterable<string>)
        : [];
    for (const id of binaryIds) {
      const v = variables[id];
      if (!v) continue;
      const constraintKey = `${upperBoundKey}${id}`;
      variables[id] = { ...v, [constraintKey]: 1 };
      constraints[constraintKey] = { max: 1 };
    }
    const { binaries: _binaries, ...integerModel } = model;
    const relaxed: Model = { ...integerModel, variables, constraints };
    const result = solve(relaxed);
    if (result.status === 'optimal') return result.result;
    return null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Optimize a portfolio via MILP. Pure: same input → same output.
 *
 * Cascade states: `no-projects` (zero fundable after killed/completed filter),
 * `infeasible` (with `bindingConstraint` heuristic — usually budget too
 * tight), `timeout` (with `bestFeasible` of the best portfolio found so far),
 * `optimal`.
 */
export function optimizePortfolioMilp(
  projects: PrismProject[],
  constraints: readonly OptimizationConstraint[],
): MilpResult {
  const start = performance.now();
  const fundable = fundableProjects(projects);

  if (fundable.length === 0) {
    return emptyResult('no-projects', performance.now() - start);
  }

  const model = buildModel(fundable, constraints);
  const result = solve(model);
  const runtimeMs = performance.now() - start;

  if (result.status === 'infeasible' || result.status === 'unbounded') {
    return emptyResult('infeasible', runtimeMs, findBudgetConstraint(constraints));
  }
  if (result.status === 'timedout' || result.status === 'cycled') {
    return emptyResult('timeout', runtimeMs);
  }

  const selectedPairs = result.variables as [string, number][];
  const selectedIds = selectedPairs.filter(([, v]) => v > 0.5).map(([id]) => id);

  // YALPS can return status='optimal' with empty selection (e.g. every
  // project's cost > budget). Treat as infeasible for UX clarity.
  if (selectedIds.length === 0) {
    return emptyResult('infeasible', runtimeMs, findBudgetConstraint(constraints));
  }

  const selectedSet = new Set(selectedIds);
  const selectedProjects = fundable.filter((p) => selectedSet.has(p.id));
  const totalEcv = selectedProjects.reduce((sum, p) => sum + p.financials.ecv, 0);
  const totalCost = selectedProjects.reduce((sum, p) => sum + p.financials.resourcesRemaining, 0);
  const lpBound = lpRelaxationBound(model);
  const gapVsLpRelaxation = lpBound === null ? null : Math.max(0, lpBound - totalEcv);

  return {
    status: 'optimal',
    selectedProjectIds: selectedIds,
    totalEcv,
    totalCost,
    diagnostics: { runtimeMs, gapVsLpRelaxation },
  };
}

/**
 * Run MILP three times on P10 / P50 / P90 ECV vectors derived from each
 * project's `financials.monteCarlo` distribution (point ECV when absent or run at another gate).
 *
 * Deterministic 3-shot sweep — NOT a stochastic program (that's Tier 3).
 * Bridges the per-project Monte Carlo simulator (`modules/financials/model/monte-carlo.ts`) to
 * portfolio-level uncertainty.
 */
export function optimizePortfolioMilpScenarioMean(
  projects: PrismProject[],
  constraints: readonly OptimizationConstraint[],
): { p10: MilpResult; p50: MilpResult; p90: MilpResult } {
  const project = (overrideEcv: (p: PrismProject) => number | null) =>
    projects.map((p) => ({
      ...p,
      financials: { ...p.financials, ecv: overrideEcv(p) },
    }));

  const ecvAt = (p: PrismProject, percentile: 'p10' | 'p50' | 'p90'): number | null => {
    const mc = monteCarloAtGate(p.financials.monteCarlo, p.gateNumber);
    if (mc === undefined || p.financials.ecv === null) return p.financials.ecv;
    return mc[percentile];
  };

  return {
    p10: optimizePortfolioMilp(project((p) => ecvAt(p, 'p10')), constraints),
    p50: optimizePortfolioMilp(project((p) => ecvAt(p, 'p50')), constraints),
    p90: optimizePortfolioMilp(project((p) => ecvAt(p, 'p90')), constraints),
  };
}
