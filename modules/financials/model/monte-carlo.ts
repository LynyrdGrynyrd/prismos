import type { DistributionConfig, MonteCarloConfig, MonteCarloResult, HistogramBin, StoredMonteCarlo } from './monte-carlo-schema';
import type { ProjectFinancials } from './project-financials';
import { calculateEcvForGate } from './financial-calculator';

/**
 * Samples a value from a triangular or uniform distribution using the inverse CDF method.
 *
 * Triangular inverse CDF:
 *   Let fc = (mode - min) / (max - min)
 *   If U < fc: X = min + sqrt(U * (max - min) * (mode - min))
 *   Else:      X = max - sqrt((1 - U) * (max - min) * (max - mode))
 *
 * @see Law, A.M. (2015). "Simulation Modeling and Analysis." 5th ed. McGraw-Hill. §8.3 (triangular inverse CDF).
 */
export function sampleDistribution(config: DistributionConfig): number {
  const { type, min, max } = config;

  if (min === max) return min;

  const u = Math.random();

  if (type === 'uniform') {
    return min + u * (max - min);
  }

  // triangular
  const mode = config.mode ?? (min + max) / 2;
  const fc = (mode - min) / (max - min);

  if (u < fc) {
    return min + Math.sqrt(u * (max - min) * (mode - min));
  }
  return max - Math.sqrt((1 - u) * (max - min) * (max - mode));
}

/**
 * Linear interpolation percentile (Type 7 / Hyndman-Fan).
 * Matches R default and NumPy default behavior.
 *
 * @param sortedSamples - Array sorted ascending. Returns 0 if empty.
 * @param p - Percentile in [0, 1].
 * @see Hyndman, R.J. & Fan, Y. (1996). "Sample Quantiles in Statistical Packages." The American Statistician 50(4):361–365.
 */
export function percentile(sortedSamples: number[], p: number): number {
  const n = sortedSamples.length;
  if (n === 0) return 0;
  if (n === 1) return sortedSamples[0]!;

  const h = (n - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  const frac = h - lo;

  // p in [0, 1] keeps lo and hi inside the array.
  return sortedSamples[lo]! + frac * (sortedSamples[hi]! - sortedSamples[lo]!);
}

/**
 * Builds an equal-width histogram from a set of sample values.
 *
 * @param samples - Raw (unsorted) sample values.
 * @param binCount - Number of bins. Defaults to 30.
 */
export function buildHistogram(samples: number[], binCount = 30): HistogramBin[] {
  if (samples.length === 0) return [];

  const min = Math.min(...samples);
  const max = Math.max(...samples);

  // Guard against degenerate single-value distributions
  const range = max - min;
  const width = range === 0 ? 1 : range / binCount;

  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => ({
    binStart: min + i * width,
    binEnd: min + (i + 1) * width,
    count: 0,
  }));

  for (const v of samples) {
    const idx = range === 0
      ? 0
      : Math.min(Math.floor((v - min) / width), binCount - 1);
    bins[idx]!.count += 1;
  }

  return bins;
}

/**
 * Runs a Monte Carlo simulation for ECV uncertainty at a given gate.
 *
 * Pc, Pd, and Pv are sampled independently on each iteration using their
 * respective distributions from `config`. This assumes independence between
 * technical and commercial success probabilities, a PrismOS simplification.
 * If `saleValueDistribution` is provided, S is also sampled; otherwise the
 * deterministic `financials.pv` is used. Pf is sampled at Gate 2 if
 * `pfDistribution` is configured; otherwise `financials.probabilityFeasibilitySuccess`
 * is used as a fixed scalar.
 *
 * @param gateNumber - Current gate (1–5). Gate 1 always returns zero-valued result.
 * @param financials - ProjectFinancials containing cost parameters and fallback probabilities.
 * @param config - Monte Carlo configuration including distributions and iteration count.
 * @returns MonteCarloResult with sorted samples, histogram, percentiles, and summary stats.
 *
 * The simulation is PrismOS's own design, not a Cooper method: Cooper (2023, IEEE EMR 51(2),
 * sec. 4.4) discusses Monte Carlo only to criticise it. Each sample uses his gate formulas.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High
 *   Uncertainty Exists." IEEE Engineering Management Review 51(2), Appendix B (the gate formulas).
 */
export function runMonteCarloEcv(
  gateNumber: number,
  financials: ProjectFinancials,
  config: MonteCarloConfig,
): MonteCarloResult {
  const { iterations, pcDistribution, pdDistribution, pvDistribution, pfDistribution, saleValueDistribution } = config;
  const { commercializationCost: c, validationCost: v, devCost: d, feasibilityCost: f, pv: pvFixed } = financials;
  const pfFixed = financials.probabilityFeasibilitySuccess;

  const ecvSamples: number[] = new Array(iterations);

  for (let i = 0; i < iterations; i++) {
    const sampledPc = sampleDistribution(pcDistribution);
    const sampledPd = sampleDistribution(pdDistribution);
    const sampledPv = sampleDistribution(pvDistribution);
    const sampledPf = pfDistribution ? sampleDistribution(pfDistribution) : pfFixed;
    const sampledS = saleValueDistribution ? sampleDistribution(saleValueDistribution) : pvFixed;

    // The gate's own ECV formula; Gate 1 has none, so its samples are 0.
    ecvSamples[i] = calculateEcvForGate(gateNumber, sampledS, sampledPc, sampledPd, sampledPv, sampledPf, c, v, d, f) ?? 0;
  }

  const sorted = [...ecvSamples].sort((a, b) => a - b);

  const mean = ecvSamples.reduce((acc, x) => acc + x, 0) / iterations;
  const variance = ecvSamples.reduce((acc, x) => acc + (x - mean) ** 2, 0) / iterations;
  const stdDev = Math.sqrt(variance);
  const probabilityPositive = ecvSamples.filter(x => x > 0).length / iterations;

  return {
    ecvSamples: sorted,
    histogram: buildHistogram(sorted),
    p10: percentile(sorted, 0.10),
    p25: percentile(sorted, 0.25),
    p50: percentile(sorted, 0.50),
    p75: percentile(sorted, 0.75),
    p90: percentile(sorted, 0.90),
    mean,
    stdDev,
    probabilityPositive,
    iterations,
    computedAt: new Date().toISOString(),
  };
}

/**
 * A stored Monte Carlo summary counts only at the gate whose ECV formula it ran (G-09): after a gate
 * move it is stale, and neither its results nor its inputs show. One saved before the summary
 * recorded its gate counts as run at the project's gate.
 */
export function monteCarloAtGate(
  monteCarlo: StoredMonteCarlo | undefined,
  gateNumber: number,
): StoredMonteCarlo | undefined {
  if (monteCarlo === undefined) return undefined;
  return (monteCarlo.gateNumber ?? gateNumber) === gateNumber ? monteCarlo : undefined;
}
