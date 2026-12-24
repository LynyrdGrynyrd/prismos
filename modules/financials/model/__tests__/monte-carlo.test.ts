import { describe, it, expect, vi } from 'vitest';
import { sampleDistribution, runMonteCarloEcv, buildHistogram, percentile, currentMonteCarlo } from '../monte-carlo';
import { calculateEcvForGate } from '../financial-calculator';
import type { DistributionConfig, MonteCarloConfig, StoredMonteCarlo } from '../monte-carlo-schema';
import type { ProjectFinancials } from '../project-financials';

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

function makeFinancials(overrides: Partial<ProjectFinancials> = {}): ProjectFinancials {
  return {
    devCost: 1_000_000,
    commercializationCost: 800_000,
    validationCost: 500_000,
    feasibilityCost: 200_000,
    discountRate: 0.1,
    cashFlows: [],
    probabilityFeasibilitySuccess: 0.8,
    probabilityDevelopmentSuccess: 0.8,
    probabilityValidationSuccess: 0.9,
    probabilityCommercialSuccess: 0.7,
    resourcesRemaining: 1_500_000,
    resourcesRemainingUnit: 'dollars',
    pv: 5_000_000,
    ecv: 0,
    ...overrides,
  };
}

function makeConfig(overrides: Partial<MonteCarloConfig> = {}): MonteCarloConfig {
  return {
    iterations: 10_000,
    pcDistribution: { type: 'uniform', min: 0.6, max: 0.8 },
    pdDistribution: { type: 'uniform', min: 0.7, max: 0.9 },
    pvDistribution: { type: 'uniform', min: 0.8, max: 1.0 },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// sampleDistribution
// ---------------------------------------------------------------------------

describe('sampleDistribution', () => {
  describe('uniform distribution', () => {
    it('all 10K samples are within [min, max]', () => {
      const config: DistributionConfig = { type: 'uniform', min: 0.2, max: 0.8 };
      for (let i = 0; i < 10_000; i++) {
        const v = sampleDistribution(config);
        expect(v).toBeGreaterThanOrEqual(0.2);
        expect(v).toBeLessThanOrEqual(0.8);
      }
    });

    it('mean ≈ (min + max) / 2 within ±5%', () => {
      const config: DistributionConfig = { type: 'uniform', min: 0.2, max: 0.8 };
      const n = 10_000;
      let sum = 0;
      for (let i = 0; i < n; i++) sum += sampleDistribution(config);
      const mean = sum / n;
      const expected = (0.2 + 0.8) / 2;
      expect(mean).toBeGreaterThan(expected * 0.95);
      expect(mean).toBeLessThan(expected * 1.05);
    });
  });

  describe('triangular distribution', () => {
    it('all 10K samples are within [min, max]', () => {
      const config: DistributionConfig = { type: 'triangular', min: 0.1, mode: 0.5, max: 0.9 };
      for (let i = 0; i < 10_000; i++) {
        const v = sampleDistribution(config);
        expect(v).toBeGreaterThanOrEqual(0.1);
        expect(v).toBeLessThanOrEqual(0.9);
      }
    });

    it('mode is the most frequent bin (approximate)', () => {
      const config: DistributionConfig = { type: 'triangular', min: 0.0, mode: 0.7, max: 1.0 };
      const n = 50_000;
      const binCount = 10;
      const binWidth = 1.0 / binCount;
      const bins = new Array(binCount).fill(0);
      for (let i = 0; i < n; i++) {
        const v = sampleDistribution(config);
        const idx = Math.min(Math.floor(v / binWidth), binCount - 1);
        bins[idx]++;
      }
      const peakBin = bins.indexOf(Math.max(...bins));
      // mode=0.7 falls in bin index 7 (0.70–0.80); allow ±1 bin tolerance
      expect(peakBin).toBeGreaterThanOrEqual(6);
      expect(peakBin).toBeLessThanOrEqual(8);
    });
  });

  describe('edge cases', () => {
    it('min === max always returns that value', () => {
      const config: DistributionConfig = { type: 'uniform', min: 0.5, max: 0.5 };
      for (let i = 0; i < 100; i++) {
        expect(sampleDistribution(config)).toBe(0.5);
      }
    });

    it('mode === min (right-skewed) stays within bounds', () => {
      const config: DistributionConfig = { type: 'triangular', min: 0.1, mode: 0.1, max: 0.9 };
      for (let i = 0; i < 1_000; i++) {
        const v = sampleDistribution(config);
        expect(v).toBeGreaterThanOrEqual(0.1);
        expect(v).toBeLessThanOrEqual(0.9);
      }
    });

    it('mode === max (left-skewed) stays within bounds', () => {
      const config: DistributionConfig = { type: 'triangular', min: 0.1, mode: 0.9, max: 0.9 };
      for (let i = 0; i < 1_000; i++) {
        const v = sampleDistribution(config);
        expect(v).toBeGreaterThanOrEqual(0.1);
        expect(v).toBeLessThanOrEqual(0.9);
      }
    });
  });
});

// ---------------------------------------------------------------------------
// runMonteCarloEcv
// ---------------------------------------------------------------------------

describe('runMonteCarloEcv', () => {
  it('Gate 3: P50 is within 20% of point-estimate ECV', () => {
    // Gate 3 formula: ECV = S × Ps - C × Pt - V × Pd - D
    // Pc=0.7, Pd=0.8, Pv=0.9 → Pt=0.72, Ps=0.504
    // S=5_000_000, C=800_000, V=500_000, D=1_000_000
    // Point ECV = 5M×0.504 - 0.8M×0.72 - 0.5M×0.8 - 1M
    //           = 2_520_000 - 576_000 - 400_000 - 1_000_000 = 544_000
    const pointEcv = 544_000;
    const financials = makeFinancials({
      probabilityCommercialSuccess: 0.7,
      probabilityDevelopmentSuccess: 0.8,
      probabilityValidationSuccess: 0.9,
      pv: 5_000_000,
      devCost: 1_000_000,
      validationCost: 500_000,
      commercializationCost: 800_000,
    });
    const config = makeConfig({
      iterations: 10_000,
      pcDistribution: { type: 'uniform', min: 0.7, max: 0.7 },
      pdDistribution: { type: 'uniform', min: 0.8, max: 0.8 },
      pvDistribution: { type: 'uniform', min: 0.9, max: 0.9 },
    });
    const result = runMonteCarloEcv(3, financials, config);
    expect(result.p50).toBeGreaterThan(pointEcv * 0.8);
    expect(result.p50).toBeLessThan(pointEcv * 1.2);
  });

  it('Gate 5: P50 matches simplified formula S × Pc - C', () => {
    // Gate 5: ECV = S × Pc - C
    // S=5M, Pc=0.7, C=800_000 → 3_500_000 - 800_000 = 2_700_000
    const expected = 2_700_000;
    const financials = makeFinancials({ pv: 5_000_000, commercializationCost: 800_000 });
    const config = makeConfig({
      iterations: 10_000,
      pcDistribution: { type: 'uniform', min: 0.7, max: 0.7 },
      pdDistribution: { type: 'uniform', min: 0.8, max: 0.8 },
      pvDistribution: { type: 'uniform', min: 0.9, max: 0.9 },
    });
    const result = runMonteCarloEcv(5, financials, config);
    expect(result.p50).toBeCloseTo(expected, -2);
  });

  // One ECV formula: with no spread, every sample is the gate's own ECV (Gate 1 has none, so 0).
  it.each([2, 3, 4, 5])('Gate %i: with no spread, every sample is calculateEcvForGate', (gate) => {
    const financials = makeFinancials();
    const fixed = (value: number) => ({ type: 'uniform' as const, min: value, max: value });
    const config = makeConfig({ iterations: 50, pcDistribution: fixed(0.7), pdDistribution: fixed(0.8), pvDistribution: fixed(0.9), pfDistribution: fixed(0.6) });
    const expected = calculateEcvForGate(gate, { s: financials.pv, pc: 0.7, pd: 0.8, pv: 0.9, pf: 0.6, c: 800_000, v: 500_000, d: 1_000_000, f: 200_000 });
    expect(new Set(runMonteCarloEcv(gate, financials, config).ecvSamples)).toEqual(new Set([expected]));
  });

  it('Gate 3 Robo-Picker: with no spread, every sample is $1,112,500', () => {
    const financials = makeFinancials({ pv: 8_000_000, commercializationCost: 500_000, validationCost: 700_000, devCost: 600_000 });
    const fixed = (value: number) => ({ type: 'uniform' as const, min: value, max: value });
    const config = makeConfig({ iterations: 10, pcDistribution: fixed(0.6), pdDistribution: fixed(0.625), pvDistribution: fixed(0.8) });
    for (const sample of runMonteCarloEcv(3, financials, config).ecvSamples) expect(sample).toBeCloseTo(1_112_500, 2);
  });

  // Math.random steps evenly from 0 to 1, so Pc does too and the ECV runs in a straight line from
  // -$500,000 (Pc 0) to $4,500,000 (Pc 100%): every statistic has a value known by hand.
  it('reads its percentiles, mean and standard deviation off the runs', () => {
    let draw = 0;
    const random = vi.spyOn(Math, 'random').mockImplementation(() => draw++ / 100);
    try {
      const sure = { type: 'uniform' as const, min: 1, max: 1 };
      const config = makeConfig({
        iterations: 101,
        pcDistribution: { type: 'uniform', min: 0, max: 1 },
        pdDistribution: sure,
        pvDistribution: sure,
      });
      const result = runMonteCarloEcv(5, makeFinancials({ commercializationCost: 500_000 }), config);
      expect(result.p10).toBeCloseTo(0, 4);
      expect(result.p25).toBeCloseTo(750_000, 4);
      expect(result.p50).toBeCloseTo(2_000_000, 4);
      expect(result.p75).toBeCloseTo(3_250_000, 4);
      expect(result.p90).toBeCloseTo(4_000_000, 4);
      expect(result.mean).toBeCloseTo(2_000_000, 4);
      // 101 even steps of $50,000: the population SD is 50,000 x sqrt((101^2 - 1) / 12).
      expect(result.stdDev).toBeCloseTo(50_000 * Math.sqrt(850), 4);
    } finally {
      random.mockRestore();
    }
  });

  it('draws the payoff from its range when it has one', () => {
    const sure = { type: 'uniform' as const, min: 1, max: 1 };
    const config = makeConfig({
      iterations: 500,
      pcDistribution: sure,
      pdDistribution: sure,
      pvDistribution: sure,
      saleValueDistribution: { type: 'uniform', min: 4_000_000, max: 6_000_000 },
    });
    const { ecvSamples } = runMonteCarloEcv(5, makeFinancials(), config);
    expect(ecvSamples[0]).toBeGreaterThanOrEqual(3_200_000);
    expect(ecvSamples.at(-1)).toBeLessThanOrEqual(5_200_000);
    expect(new Set(ecvSamples).size).toBeGreaterThan(100);
  });

  it('Gate 1: all samples are 0', () => {
    const result = runMonteCarloEcv(1, makeFinancials(), makeConfig({ iterations: 1_000 }));
    expect(result.ecvSamples.every(v => v === 0)).toBe(true);
    expect(result.p50).toBe(0);
  });

  it('all-zero probabilities → probabilityPositive ≈ 0', () => {
    const financials = makeFinancials({ pv: 5_000_000, devCost: 1_000_000 });
    const config = makeConfig({
      iterations: 1_000,
      pcDistribution: { type: 'uniform', min: 0, max: 0 },
      pdDistribution: { type: 'uniform', min: 0, max: 0 },
      pvDistribution: { type: 'uniform', min: 0, max: 0 },
    });
    const result = runMonteCarloEcv(3, financials, config);
    expect(result.probabilityPositive).toBe(0);
  });

  it('does not count a run that breaks even as a gain', () => {
    // No costs and no payoff: every run is worth exactly $0.
    const nothing = makeFinancials({ devCost: 0, commercializationCost: 0, validationCost: 0, feasibilityCost: 0, pv: 0 });
    expect(runMonteCarloEcv(3, nothing, makeConfig({ iterations: 100 }))).toMatchObject({ mean: 0, probabilityPositive: 0 });
  });

  it('probabilityPositive is always in [0, 1]', () => {
    const result = runMonteCarloEcv(3, makeFinancials(), makeConfig());
    expect(result.probabilityPositive).toBeGreaterThanOrEqual(0);
    expect(result.probabilityPositive).toBeLessThanOrEqual(1);
  });

  it('result has correct iteration count', () => {
    const config = makeConfig({ iterations: 500 });
    const result = runMonteCarloEcv(3, makeFinancials(), config);
    expect(result.iterations).toBe(500);
    expect(result.ecvSamples).toHaveLength(500);
  });
});

// ---------------------------------------------------------------------------
// buildHistogram
// ---------------------------------------------------------------------------

describe('buildHistogram', () => {
  it('100 identical values → all count in one bin', () => {
    const samples = new Array(100).fill(42);
    const bins = buildHistogram(samples);
    const nonEmpty = bins.filter(b => b.count > 0);
    expect(nonEmpty).toHaveLength(1);
    expect(nonEmpty[0]!.count).toBe(100);
  });

  it('known spread data → correct total bin count and sum', () => {
    const samples = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const binCount = 5;
    const bins = buildHistogram(samples, binCount);
    expect(bins).toHaveLength(binCount);
    const total = bins.reduce((acc, b) => acc + b.count, 0);
    expect(total).toBe(samples.length);
  });

  it('empty array → empty histogram', () => {
    expect(buildHistogram([])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// percentile
// ---------------------------------------------------------------------------

describe('percentile', () => {
  it('[1,2,3,4,5] → P50 = 3', () => {
    expect(percentile([1, 2, 3, 4, 5], 0.5)).toBe(3);
  });

  it('P0 ≈ min value', () => {
    const arr = [1, 2, 3, 4, 5];
    expect(percentile(arr, 0)).toBe(1);
  });

  it('P100 ≈ max value', () => {
    const arr = [1, 2, 3, 4, 5];
    expect(percentile(arr, 1)).toBe(5);
  });

  it('empty array → returns 0', () => {
    expect(percentile([], 0.5)).toBe(0);
  });

  it('single element always returns that element', () => {
    expect(percentile([42], 0)).toBe(42);
    expect(percentile([42], 0.5)).toBe(42);
    expect(percentile([42], 1)).toBe(42);
  });
});

// ---------------------------------------------------------------------------
// currentMonteCarlo
// ---------------------------------------------------------------------------

describe('currentMonteCarlo', () => {
  const summary = (stamp: Partial<Pick<StoredMonteCarlo, 'gateNumber' | 'ecv'>>): StoredMonteCarlo => ({
    config: makeConfig(),
    p10: 1, p50: 2, p90: 3, mean: 2, probabilityPositive: 0.9, computedAt: '2026-12-01T00:00:00Z',
    ...stamp,
  });

  it('keeps a summary run at the project gate, on the ECV the project still has', () => {
    const monteCarlo = summary({ gateNumber: 3, ecv: 1_112_500 });
    expect(currentMonteCarlo({ monteCarlo, ecv: 1_112_500 }, 3)).toBe(monteCarlo);
  });

  it('drops a summary run at another gate', () => {
    expect(currentMonteCarlo({ monteCarlo: summary({ gateNumber: 3 }), ecv: 100 }, 4)).toBeUndefined();
  });

  it('drops a summary once an edit has moved the ECV it was run on', () => {
    // Robo-Picker with Pc cut from 60% to 10%: ECV falls to -$887,500 while the old run says P50 $1.1M.
    const monteCarlo = summary({ gateNumber: 3, ecv: 1_112_500 });
    expect(currentMonteCarlo({ monteCarlo, ecv: -887_500 }, 3)).toBeUndefined();
  });

  it('counts a summary saved without its gate or ECV as run on the project as it is', () => {
    const monteCarlo = summary({});
    expect(currentMonteCarlo({ monteCarlo, ecv: 100 }, 4)).toBe(monteCarlo);
  });

  it('has nothing to keep without a summary or an ECV', () => {
    expect(currentMonteCarlo({ ecv: 100 }, 3)).toBeUndefined();
    expect(currentMonteCarlo({ monteCarlo: summary({}), ecv: null }, 3)).toBeUndefined();
  });
});
