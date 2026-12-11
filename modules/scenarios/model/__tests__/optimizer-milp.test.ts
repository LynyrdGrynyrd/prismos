import { describe, expect, it } from 'vitest';
import { optimizePortfolioMilp, optimizePortfolioMilpScenarioMean } from '../optimizer-milp';
import type { PrismProject } from '@/modules/projects/model';
import {
  ALL_OVER_BUDGET_PROJECTS,
  BUDGET_10_ONLY,
  BUDGET_15_INCREMENTAL_60PCT,
  BUDGET_18_ONLY,
  EMPTY_PROJECT_LIST,
  GREEDY_COUNTEREXAMPLE_PROJECTS,
  INFEASIBLE_BUDGET_TOO_TIGHT,
  MIXED_BUCKET_PROJECTS,
  MUTEX_AB,
  MUTEX_PROJECTS,
  PREREQ_CHILD_REQUIRES_PARENT,
  PREREQ_PROJECTS,
} from './optimizer-projects';
import { OptimizationConstraintArraySchema } from '../optimizer-types';

describe('optimizePortfolioMilp — happy paths', () => {
  it('beats greedy on the canonical greedy-by-PI counterexample', () => {
    // Greedy would pick p_high (ECV=9). MILP picks {p_mid_a, p_mid_b} (ECV=12).
    const result = optimizePortfolioMilp(GREEDY_COUNTEREXAMPLE_PROJECTS, BUDGET_10_ONLY);
    expect(result.status).toBe('optimal');
    expect(result.totalEcv).toBe(12);
    expect(result.selectedProjectIds.sort()).toEqual(['p_mid_a', 'p_mid_b']);
    expect(result.totalCost).toBe(10);
  });

  it('reports optimality gap vs LP relaxation', () => {
    const result = optimizePortfolioMilp(GREEDY_COUNTEREXAMPLE_PROJECTS, BUDGET_10_ONLY);
    // LP relaxation: take p_high (cost 7, ECV 9) + 0.6 of p_mid_a (cost 3, ECV 3.6) = 12.6.
    // MILP: 12 (B+C). Gap = 0.6.
    expect(result.diagnostics.gapVsLpRelaxation).toBeCloseTo(0.6, 5);
  });

  it('records runtimeMs in diagnostics (>= 0)', () => {
    const result = optimizePortfolioMilp(GREEDY_COUNTEREXAMPLE_PROJECTS, BUDGET_10_ONLY);
    expect(result.diagnostics.runtimeMs).toBeGreaterThanOrEqual(0);
  });
});

describe('optimizePortfolioMilp — strategic bucket constraints', () => {
  it('honors a 60%-incremental floor', () => {
    const result = optimizePortfolioMilp(MIXED_BUCKET_PROJECTS, BUDGET_15_INCREMENTAL_60PCT);
    expect(result.status).toBe('optimal');
    // Sum of selected incremental costs ≥ 60% of total selected cost.
    const incCost = MIXED_BUCKET_PROJECTS
      .filter((p) => result.selectedProjectIds.includes(p.id) && p.innovationType === 'incremental')
      .reduce((s, p) => s + p.financials.resourcesRemaining, 0);
    expect(incCost / result.totalCost).toBeGreaterThanOrEqual(0.6 - 1e-9);
  });
});

describe('optimizePortfolioMilp — mutex constraint', () => {
  it('selects at most one of the mutex group', () => {
    const result = optimizePortfolioMilp(MUTEX_PROJECTS, MUTEX_AB);
    expect(result.status).toBe('optimal');
    const mutexSelected = result.selectedProjectIds.filter((id) => ['mutex_a', 'mutex_b'].includes(id));
    expect(mutexSelected.length).toBeLessThanOrEqual(1);
    // Independent project should always make the cut (ECV=8, cost=5, far under budget=100)
    expect(result.selectedProjectIds).toContain('independent');
  });
});

describe('optimizePortfolioMilp — prerequisite constraint', () => {
  it('drags parent in when child is selected', () => {
    const result = optimizePortfolioMilp(PREREQ_PROJECTS, PREREQ_CHILD_REQUIRES_PARENT);
    expect(result.status).toBe('optimal');
    const ids = new Set(result.selectedProjectIds);
    if (ids.has('child')) {
      expect(ids.has('parent')).toBe(true);
    }
    // Parent + child = ECV 11, cost 9. Unrelated = ECV 5, cost 6. Budget 12.
    // Optimal = parent + child = 11 (can't fit unrelated too: 9+6=15 > 12).
    expect(result.totalEcv).toBe(11);
  });
});

describe('optimizePortfolioMilp — cascade error states', () => {
  it('returns no-projects when input list is empty', () => {
    const result = optimizePortfolioMilp(EMPTY_PROJECT_LIST, BUDGET_10_ONLY);
    expect(result.status).toBe('no-projects');
    expect(result.selectedProjectIds).toEqual([]);
    expect(result.totalEcv).toBe(0);
    expect(result.totalCost).toBe(0);
  });

  it('returns no-projects when all projects are killed/completed/invalid', () => {
    const killed = GREEDY_COUNTEREXAMPLE_PROJECTS.map((p) => ({ ...p, status: 'killed' as const }));
    const result = optimizePortfolioMilp(killed, BUDGET_10_ONLY);
    expect(result.status).toBe('no-projects');
  });

  it('returns infeasible when budget is too tight for any single project', () => {
    const result = optimizePortfolioMilp(ALL_OVER_BUDGET_PROJECTS, INFEASIBLE_BUDGET_TOO_TIGHT);
    expect(result.status).toBe('infeasible');
    expect(result.bindingConstraint?.type).toBe('budget');
  });
});

describe('optimizePortfolioMilp — determinism', () => {
  it('returns identical results across 50 runs (snapshot stability)', () => {
    const baseline = JSON.stringify(optimizePortfolioMilp(GREEDY_COUNTEREXAMPLE_PROJECTS, BUDGET_10_ONLY));
    for (let i = 0; i < 50; i++) {
      // strip runtimeMs since it varies
      const next = optimizePortfolioMilp(GREEDY_COUNTEREXAMPLE_PROJECTS, BUDGET_10_ONLY);
      const current = { ...next, diagnostics: { ...next.diagnostics, runtimeMs: 0 } };
      const baselineParsed = JSON.parse(baseline);
      baselineParsed.diagnostics.runtimeMs = 0;
      expect(JSON.stringify(current)).toBe(JSON.stringify(baselineParsed));
    }
  });
});

describe('OptimizationConstraintSchema (Zod versioning)', () => {
  it('validates a budget constraint', () => {
    const ok = OptimizationConstraintArraySchema.safeParse([{ version: 1, type: 'budget', max: 10 }]);
    expect(ok.success).toBe(true);
  });

  it('rejects a constraint without version', () => {
    const fail = OptimizationConstraintArraySchema.safeParse([{ type: 'budget', max: 10 }]);
    expect(fail.success).toBe(false);
  });

  it('rejects an unknown constraint type (no silent acceptance)', () => {
    const fail = OptimizationConstraintArraySchema.safeParse([{ version: 1, type: 'unknownType', foo: 1 }]);
    expect(fail.success).toBe(false);
  });

  it('validates the full BUDGET_15_INCREMENTAL_60PCT scenario', () => {
    const ok = OptimizationConstraintArraySchema.safeParse(BUDGET_15_INCREMENTAL_60PCT);
    expect(ok.success).toBe(true);
  });
});

describe('optimizePortfolioMilpScenarioMean (A5 wrapper)', () => {
  it('returns 3 results — one per percentile', () => {
    const result = optimizePortfolioMilpScenarioMean(GREEDY_COUNTEREXAMPLE_PROJECTS, BUDGET_10_ONLY);
    expect(result.p10.status).toBe('optimal');
    expect(result.p50.status).toBe('optimal');
    expect(result.p90.status).toBe('optimal');
  });

  it('falls back to point ECV when project has no monteCarlo data (matches MILP single-shot)', () => {
    const single = optimizePortfolioMilp(GREEDY_COUNTEREXAMPLE_PROJECTS, BUDGET_10_ONLY);
    const wrapper = optimizePortfolioMilpScenarioMean(GREEDY_COUNTEREXAMPLE_PROJECTS, BUDGET_10_ONLY);
    // No MC data → all 3 percentiles use point ECV → all 3 = single-shot result.
    expect(wrapper.p10.totalEcv).toBe(single.totalEcv);
    expect(wrapper.p50.totalEcv).toBe(single.totalEcv);
    expect(wrapper.p90.totalEcv).toBe(single.totalEcv);
  });

  it('uses Monte Carlo p10/p50/p90 when present on financials', () => {
    const projectsWithMc = GREEDY_COUNTEREXAMPLE_PROJECTS.map((p) => ({
      ...p,
      financials: {
        ...p.financials,
        monteCarlo: p.id === 'p_high'
          ? { p10: 5, p25: 6, p50: 9, p75: 12, p90: 15, samples: [], iterations: 10000, completedAt: '2026-04-26', config: {} as never }
          : { p10: 4, p25: 5, p50: 6, p75: 7, p90: 8, samples: [], iterations: 10000, completedAt: '2026-04-26', config: {} as never },
      },
    }));
    // Override-to-`as never`: we don't care about the deeper config shape for this test
    const result = optimizePortfolioMilpScenarioMean(projectsWithMc as never, BUDGET_18_ONLY);
    expect(result.p10.status).toBe('optimal');
    expect(result.p90.status).toBe('optimal');
    // p90 ECV ≥ p10 ECV by monotonicity of MILP under input ordering (when same selection).
    // Don't assert strict equality — MILP may pick different portfolios at different percentiles.
    expect(result.p90.totalEcv).toBeGreaterThanOrEqual(result.p10.totalEcv);
  });
});

describe('a Monte Carlo summary and the gate it was run at (G-09)', () => {
  const [high, ...rest] = GREEDY_COUNTEREXAMPLE_PROJECTS;
  // p_high's summary says 100 at every percentile: used, it makes p_high the whole pick.
  const withSummary = (gateNumber?: number): PrismProject[] => [
    {
      ...high!,
      financials: {
        ...high!.financials,
        monteCarlo: {
          config: {
            iterations: 10_000,
            pcDistribution: { type: 'uniform' as const, min: 0.5, max: 0.7 },
            pdDistribution: { type: 'uniform' as const, min: 0.5, max: 0.7 },
            pvDistribution: { type: 'uniform' as const, min: 0.5, max: 0.7 },
          },
          ...(gateNumber === undefined ? {} : { gateNumber }),
          p10: 100,
          p50: 100,
          p90: 100,
          mean: 100,
          probabilityPositive: 1,
          computedAt: '2026-12-01',
        },
      },
    },
    ...rest,
  ];

  it("uses point ECV for a summary from another gate than the project's", () => {
    const projects = withSummary(high!.gateNumber - 1);
    const single = optimizePortfolioMilp(projects, BUDGET_10_ONLY);
    const sweep = optimizePortfolioMilpScenarioMean(projects, BUDGET_10_ONLY);

    for (const result of [sweep.p10, sweep.p50, sweep.p90]) {
      expect(result.totalEcv).toBe(single.totalEcv);
    }
  });

  it("uses a summary from the project's own gate", () => {
    const sweep = optimizePortfolioMilpScenarioMean(withSummary(high!.gateNumber), BUDGET_10_ONLY);

    expect(sweep.p50.selectedProjectIds).toEqual(['p_high']);
    expect(sweep.p50.totalEcv).toBe(100);
  });

  it('counts a summary saved before it carried a gate as the project gate', () => {
    const sweep = optimizePortfolioMilpScenarioMean(withSummary(), BUDGET_10_ONLY);

    expect(sweep.p50.totalEcv).toBe(100);
  });
});

describe('projects without an ECV (Gate 1)', () => {
  const [template] = GREEDY_COUNTEREXAMPLE_PROJECTS;
  const gateOne = {
    ...template!,
    id: 'p_gate1',
    gateNumber: 1,
    financials: {
      ...template!.financials,
      ecv: null,
      resourcesRemaining: 1,
      monteCarlo: {
        config: {
          iterations: 10_000,
          pcDistribution: { type: 'uniform' as const, min: 0.5, max: 0.7 },
          pdDistribution: { type: 'uniform' as const, min: 0.5, max: 0.7 },
          pvDistribution: { type: 'uniform' as const, min: 0.5, max: 0.7 },
        },
        p10: 1_000,
        p50: 1_000,
        p90: 1_000,
        mean: 1_000,
        probabilityPositive: 1,
        computedAt: '2026-12-09',
      },
    },
  };

  it('optimizePortfolioMilp never selects them', () => {
    const result = optimizePortfolioMilp([...GREEDY_COUNTEREXAMPLE_PROJECTS, gateOne], BUDGET_10_ONLY);
    expect(result.selectedProjectIds).not.toContain('p_gate1');
    expect(result.totalEcv).toBe(12);
  });

  it('the percentile sweep ignores their Monte Carlo values too', () => {
    const sweep = optimizePortfolioMilpScenarioMean([...GREEDY_COUNTEREXAMPLE_PROJECTS, gateOne], BUDGET_10_ONLY);
    for (const result of [sweep.p10, sweep.p50, sweep.p90]) {
      expect(result.selectedProjectIds).not.toContain('p_gate1');
    }
  });
});
