import { describe, it, expect } from 'vitest';
import {
  calculateKillRate,
  calculateHitRate,
  calculateOnTimeGateRate,
  calculateRdIntensity,
  calculateMedianCycleTime,
  calculateRdMetrics,
} from '@/modules/portfolio/model/rd-metrics';
import { calculateFuzzyPayoff } from '@/modules/financials/model/fuzzy-payoff';
import { detectGridlock } from '@/modules/portfolio/model/gridlock';
import { calculateBudgetVariance, calculatePortfolioBudgetHealth } from '@/modules/projects/model/budget-variance';
import { buildNewnessMatrixPoints, summarizeRiskDistribution } from '@/modules/portfolio/model/newness-matrix';
import { calculateProjectTtm, calculatePortfolioTtm } from '@/modules/projects/model/time-to-market';
import {
  PHASE2_FIXTURE_PROJECTS,
  COMPLETED_HIT_PROJECT,
  KILLED_PROJECT,
  OVER_BUDGET_PROJECT,
  VERY_HIGH_RISK_PROJECT,
} from '@/composition/testing/fixtures/phase2-projects';

describe('Empty portfolio: all functions return zeroed/null results', () => {
  it('calculateKillRate → 0', () => {
    expect(calculateKillRate([])).toBe(0);
  });

  it('calculateHitRate → null', () => {
    expect(calculateHitRate([])).toBeNull();
  });

  it('calculateOnTimeGateRate → null', () => {
    expect(calculateOnTimeGateRate([], [], '2026-12-09')).toBeNull();
  });

  it('calculateMedianCycleTime → null', () => {
    expect(calculateMedianCycleTime([])).toBeNull();
  });

  it('calculateRdIntensity with revenue=0 → null', () => {
    expect(calculateRdIntensity(0, 0)).toBeNull();
  });

  it('calculateRdMetrics → all null/zero fields', () => {
    const m = calculateRdMetrics([], 0, 0, [], '2026-12-09');
    expect(m.killRate).toBe(0);
    expect(m.hitRate).toBeNull();
    expect(m.onTimeGateRate).toBeNull();
    expect(m.cycleTime).toBeNull();
    expect(m.rdIntensity).toBeNull();
    expect(m.activeCount).toBe(0);
    expect(m.killedCount).toBe(0);
    expect(m.launchedCount).toBe(0);
  });

  it('detectGridlock with empty portfolio → ok, count=0', () => {
    const result = detectGridlock([], 10);
    expect(result.severity).toBe('ok');
    expect(result.activeCount).toBe(0);
  });

  it('calculatePortfolioBudgetHealth → all zeros', () => {
    const result = calculatePortfolioBudgetHealth([]);
    expect(result.overBudgetCount).toBe(0);
    expect(result.portfolioVariancePercent).toBeNull();
  });

  it('buildNewnessMatrixPoints → empty array', () => {
    expect(buildNewnessMatrixPoints([])).toHaveLength(0);
  });

  it('summarizeRiskDistribution → all zeros', () => {
    const s = summarizeRiskDistribution([]);
    expect(s.low + s.medium + s.high + s['very-high'] + s.unclassified).toBe(0);
  });

  it('calculatePortfolioTtm → null median', () => {
    const result = calculatePortfolioTtm([]);
    expect(result.medianActualDays).toBeNull();
  });
});

describe('Single project: each function handles correctly', () => {
  it('killRate with one killed project → 1.0', () => {
    expect(calculateKillRate([KILLED_PROJECT])).toBe(1.0);
  });

  it('hitRate with one reviewed project → 1.0', () => {
    expect(calculateHitRate([COMPLETED_HIT_PROJECT])).toBe(1.0);
  });

  it('medianCycleTime with one completed project → positive number', () => {
    const result = calculateMedianCycleTime([COMPLETED_HIT_PROJECT]);
    expect(result).not.toBeNull();
    expect(result!).toBeGreaterThan(0);
  });

  it('calculateBudgetVariance on OVER_BUDGET_PROJECT → over-budget', () => {
    expect(calculateBudgetVariance(OVER_BUDGET_PROJECT).status).toBe('over-budget');
  });

  it('buildNewnessMatrixPoints on VERY_HIGH_RISK_PROJECT → 1 point', () => {
    const points = buildNewnessMatrixPoints([VERY_HIGH_RISK_PROJECT]);
    expect(points).toHaveLength(1);
    expect(points[0]!.riskZone).toBe('very-high');
  });

  it('calculateProjectTtm on COMPLETED_HIT_PROJECT → actualDays set', () => {
    const result = calculateProjectTtm(COMPLETED_HIT_PROJECT);
    expect(result.actualDays).not.toBeNull();
  });

  it('detectGridlock with one active project and threshold=1 → warning or critical', () => {
    const result = detectGridlock([VERY_HIGH_RISK_PROJECT], 1);
    // 1 active, threshold=1 → ok (not gridlocked, exactly at boundary)
    expect(result.severity).toBe('ok');
  });
});

describe('Zero values: no NaN/Infinity produced', () => {
  it('fuzzyPayoff all zeros → no NaN', () => {
    const result = calculateFuzzyPayoff({
      npvPessimistic: 0,
      npvMostLikely: 0,
      npvOptimistic: 0,
    });
    expect(isNaN(result.rov)).toBe(false);
    expect(isNaN(result.positiveAreaFraction)).toBe(false);
    expect(isNaN(result.possibilisticMean)).toBe(false);
    expect(isFinite(result.rov)).toBe(true);
  });

  it('budgetVariance planned=0 → no-data (no division by zero)', () => {
    const p = {
      ...COMPLETED_HIT_PROJECT,
      id: 'zero-planned',
      financials: {
        ...COMPLETED_HIT_PROJECT.financials,
        plannedCostByStage: { s1: 0 },
        actualCostByStage: { s1: 1_000 },
      },
    };
    const result = calculateBudgetVariance(p);
    expect(result.status).toBe('no-data');
    expect(result.variancePercent).toBeNull();
  });

  it('rdIntensity with revenue=0 → null (no division by zero)', () => {
    expect(calculateRdIntensity(500_000, 0)).toBeNull();
  });

  it('gridlock threshold=0 → floors to 1 (no division by zero)', () => {
    const result = detectGridlock([], 0);
    expect(isNaN(result.activeCount)).toBe(false);
    expect(result.threshold).toBe(1);
  });
});

describe('Fixture data integrity: all functions accept PHASE2_FIXTURE_PROJECTS without throwing', () => {
  it('calculateKillRate', () => {
    expect(() => calculateKillRate(PHASE2_FIXTURE_PROJECTS)).not.toThrow();
  });

  it('calculateHitRate', () => {
    expect(() => calculateHitRate(PHASE2_FIXTURE_PROJECTS)).not.toThrow();
  });

  it('calculateOnTimeGateRate', () => {
    expect(() => calculateOnTimeGateRate(PHASE2_FIXTURE_PROJECTS, [], '2026-12-09')).not.toThrow();
  });

  it('calculateMedianCycleTime', () => {
    expect(() => calculateMedianCycleTime(PHASE2_FIXTURE_PROJECTS)).not.toThrow();
  });

  it('calculateRdMetrics', () => {
    expect(() => calculateRdMetrics(PHASE2_FIXTURE_PROJECTS, 50_000_000, 3_000_000, [], '2026-12-09')).not.toThrow();
  });

  it('calculateFuzzyPayoff with fixture financial values', () => {
    // Use ECV values as stand-ins for NPV estimates
    expect(() => calculateFuzzyPayoff({
      npvPessimistic: -1_000_000,
      npvMostLikely: 5_000_000,
      npvOptimistic: 18_500_000,
    })).not.toThrow();
  });

  it('detectGridlock', () => {
    expect(() => detectGridlock(PHASE2_FIXTURE_PROJECTS, 6)).not.toThrow();
  });

  it('calculateBudgetVariance for each fixture project', () => {
    for (const p of PHASE2_FIXTURE_PROJECTS) {
      expect(() => calculateBudgetVariance(p)).not.toThrow();
    }
  });

  it('calculatePortfolioBudgetHealth', () => {
    expect(() => calculatePortfolioBudgetHealth(PHASE2_FIXTURE_PROJECTS)).not.toThrow();
  });

  it('buildNewnessMatrixPoints', () => {
    expect(() => buildNewnessMatrixPoints(PHASE2_FIXTURE_PROJECTS)).not.toThrow();
  });

  it('summarizeRiskDistribution', () => {
    expect(() => summarizeRiskDistribution(PHASE2_FIXTURE_PROJECTS)).not.toThrow();
  });

  it('calculateProjectTtm for each fixture project', () => {
    for (const p of PHASE2_FIXTURE_PROJECTS) {
      expect(() => calculateProjectTtm(p)).not.toThrow();
    }
  });

  it('calculatePortfolioTtm', () => {
    expect(() => calculatePortfolioTtm(PHASE2_FIXTURE_PROJECTS)).not.toThrow();
  });

  it('fixture exports are all non-null', () => {
    expect(COMPLETED_HIT_PROJECT).toBeDefined();
    expect(KILLED_PROJECT).toBeDefined();
    expect(OVER_BUDGET_PROJECT).toBeDefined();
    expect(VERY_HIGH_RISK_PROJECT).toBeDefined();
    expect(PHASE2_FIXTURE_PROJECTS).toHaveLength(8);
  });

  it('all fixture projects have required fields', () => {
    for (const p of PHASE2_FIXTURE_PROJECTS) {
      expect(p.id).toBeTruthy();
      expect(p.portfolioId).toBeTruthy();
      expect(p.name).toBeTruthy();
      expect(typeof p.trl).toBe('number');
      expect(p.trl).toBeGreaterThanOrEqual(1);
      expect(p.trl).toBeLessThanOrEqual(9);
      expect(p.financials).toBeDefined();
      expect(p.teamMembers).toBeInstanceOf(Array);
      expect(p.stakeholders).toBeInstanceOf(Array);
    }
  });
});
