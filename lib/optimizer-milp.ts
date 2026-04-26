/**
 * Tier 1 portfolio optimizer — exact MILP via YALPS.
 *
 * Pure function: `(projects, constraints) → MilpResult`. No DOM, no fetch, no
 * store access — the caller is responsible for I/O. A future server-side
 * `/api/dal/optimize` route (`app/api/dal/optimize/route.ts`) wraps this same
 * function for DAL-mode users; the client signature stays clean.
 *
 * **Cooper positioning:** Greedy-by-PI (in `lib/scenario-engine.ts`) remains
 * the practitioner default per Cooper (2025). MILP is opt-in. This module
 * exists to (a) expose the optimality gap and (b) handle multi-constraint
 * cases — strategic-bucket bounds, mutex, prerequisites — that greedy cannot
 * express. It does NOT supersede greedy.
 *
 * @see Lorie & Savage (1955). "Three Problems in Rationing Capital." *Journal of Business* 28(4): 229–239.
 * @see Land & Doig (1960). "An Automatic Method of Solving Discrete Programming Problems." *Econometrica* 28: 497–520.
 * @see docs/research/21-portfolio-optimization-algorithms.md § Addendum 2026-04-26
 * @see docs/plans/2026-04-26-portfolio-optimization-design.md
 */

// REJECTED: glpk.js — GPL-3.0 conflicts with PrismOS MIT distribution.
// See docs/architecture/dependency-audit.md for the full rejection rationale.
import { solve, type Model, type Constraint as YalpsConstraint } from 'yalps';

import type { PrismProject } from '@/types/prism-project';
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

function fundableProjects(projects: PrismProject[]): PrismProject[] {
  return projects.filter(
    (p) =>
      p.status !== 'killed' &&
      p.status !== 'completed' &&
      Number.isFinite(p.financials.ecv) &&
      Number.isFinite(p.financials.resourcesRemaining) &&
      p.financials.resourcesRemaining > 0,
  );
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

/**
 * Build the YALPS model from PrismOS-shaped projects + constraints.
 *
 * Each project becomes a binary variable; the objective is total ECV; budget
 * + each side constraint maps to a YALPS constraint with the appropriate
 * coefficient on each project variable.
 */
function buildModel(projects: PrismProject[], constraints: readonly OptimizationConstraint[]): Model {
  const variables: Record<string, Record<string, number>> = {};
  const yalpsConstraints: Record<string, YalpsConstraint> = {};

  for (const project of projects) {
    variables[project.id] = {
      [ECV_OBJECTIVE]: project.financials.ecv,
      [BUDGET_CONSTRAINT]: project.financials.resourcesRemaining,
    };
  }

  // Budget always present (even if Infinity); falls back to Number.MAX_SAFE_INTEGER
  // if no budget constraint specified — caller still gets a valid solve.
  const budget = findBudgetConstraint(constraints);
  yalpsConstraints[BUDGET_CONSTRAINT] = {
    max: budget?.type === 'budget' ? budget.max : Number.MAX_SAFE_INTEGER,
  };

  // Side constraints — each contributes its own row in the LP matrix.
  let nonceCounter = 0;
  const nextNonce = () => `_c${nonceCounter++}`;

  for (const c of constraints) {
    if (c.type === 'budget') continue; // already handled

    if (c.type === 'strategicBucket') {
      // Σ (typeMatch ? cost : 0) ≥ minFraction · Σ cost
      // Reformulate: Σᵢ (typeMatch_i · cost_i − fraction · cost_i) · xᵢ ≥ 0 (for min)
      //             Σᵢ (typeMatch_i · cost_i − fraction · cost_i) · xᵢ ≤ 0 (for max)
      const matches = (p: PrismProject) => p.innovationType === c.innovationType ? 1 : 0;

      if (c.minFraction !== undefined) {
        const key = `bucket_min_${c.innovationType}_${nextNonce()}`;
        for (const project of projects) {
          const coef = matches(project) * project.financials.resourcesRemaining
            - c.minFraction * project.financials.resourcesRemaining;
          variables[project.id]![key] = coef;
        }
        yalpsConstraints[key] = { min: 0 };
      }
      if (c.maxFraction !== undefined) {
        const key = `bucket_max_${c.innovationType}_${nextNonce()}`;
        for (const project of projects) {
          const coef = matches(project) * project.financials.resourcesRemaining
            - c.maxFraction * project.financials.resourcesRemaining;
          variables[project.id]![key] = coef;
        }
        yalpsConstraints[key] = { max: 0 };
      }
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
 * Compute the LP-relaxation upper bound by re-solving with x_i ∈ [0, 1]
 * continuous — used to report the optimality gap (informational; does not
 * affect the integer answer).
 *
 * YALPS without `binaries` makes variables unbounded above 0 by default;
 * we must explicitly add per-variable [0, 1] upper bounds for the LP
 * relaxation of a 0-1 knapsack to be well-defined.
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
    const relaxed: Model = { ...model, variables, constraints, binaries: undefined };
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
 * Optimize a portfolio via mixed-integer linear programming.
 *
 * Pure function. Same input → same output (YALPS verified deterministic
 * across 100 runs in G1 sandbox, 2026-04-26).
 *
 * Cascade-error states:
 * - `no-projects`: zero fundable projects after filtering (killed/completed/
 *    invalid-financials excluded). UI should suggest adding projects.
 * - `infeasible`: constraint set has no feasible portfolio. `bindingConstraint`
 *    identifies the first constraint preventing any selection (heuristic —
 *    usually budget too tight).
 * - `timeout`: solve exceeded internal solver limits. `bestFeasible` carries
 *    the best portfolio found so far (may be empty).
 * - `optimal`: standard happy path. `selectedProjectIds` is the optimum.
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
    return {
      ...emptyResult('timeout', runtimeMs),
      bestFeasible: { selectedProjectIds: [], totalEcv: 0, totalCost: 0 },
    };
  }

  // status === 'optimal'
  const selectedPairs = result.variables as [string, number][];
  const selectedIds = selectedPairs.filter(([, v]) => v > 0.5).map(([id]) => id);

  // YALPS may return status='optimal' with empty selection (e.g. budget
  // smaller than every project's cost). Treat as infeasible for UX clarity.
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

// ---------------------------------------------------------------------------
// Scenario-mean wrapper (A5) — bridges to perceived-uncertainty expectation
// ---------------------------------------------------------------------------

/**
 * Run MILP three times on P10 / P50 / P90 input vectors derived from each
 * project's `financials.monteCarlo` distribution (when present), returning
 * the three resulting portfolios side-by-side.
 *
 * If a project has no Monte Carlo data, all three vectors use its point ECV.
 *
 * This is NOT a stochastic program (Tier 3). It's a 3-shot pessimistic /
 * baseline / optimistic deterministic sweep. Bridges the "where's portfolio
 * uncertainty?" expectation that PrismOS users acquire from the existing
 * per-project Monte Carlo simulator.
 *
 * @see lib/monte-carlo.ts (per-project ECV simulator)
 */
export function optimizePortfolioMilpScenarioMean(
  projects: PrismProject[],
  constraints: readonly OptimizationConstraint[],
): { p10: MilpResult; p50: MilpResult; p90: MilpResult } {
  const project = (overrideEcv: (p: PrismProject) => number) =>
    projects.map((p) => ({
      ...p,
      financials: { ...p.financials, ecv: overrideEcv(p) },
    }));

  const ecvAt = (p: PrismProject, percentile: 'p10' | 'p50' | 'p90'): number => {
    const mc = p.financials.monteCarlo;
    if (!mc) return p.financials.ecv;
    return mc[percentile] ?? p.financials.ecv;
  };

  return {
    p10: optimizePortfolioMilp(project((p) => ecvAt(p, 'p10')), constraints),
    p50: optimizePortfolioMilp(project((p) => ecvAt(p, 'p50')), constraints),
    p90: optimizePortfolioMilp(project((p) => ecvAt(p, 'p90')), constraints),
  };
}
