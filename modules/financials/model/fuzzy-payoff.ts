import type { FuzzyPayoffInputs, FuzzyPayoffResult } from './fuzzy-payoff-schema';

/** The three scenarios in order: pessimistic below optimistic, most likely between them (inclusive). */
export function isFuzzyRangeOrdered({ npvPessimistic, npvMostLikely, npvOptimistic }: FuzzyPayoffInputs): boolean {
  return npvOptimistic > npvPessimistic && npvMostLikely >= npvPessimistic && npvMostLikely <= npvOptimistic;
}

/**
 * Fuzzy Pay-Off Method calculator for real option valuation.
 * @see Collan, M., Fullér, R., Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option Valuation." JAMS Article 238196.
 */
export function calculateFuzzyPayoff(inputs: FuzzyPayoffInputs): FuzzyPayoffResult {
  const { npvPessimistic, npvMostLikely, npvOptimistic } = inputs;
  const a = npvMostLikely;
  const alpha = a - npvPessimistic;
  const beta = npvOptimistic - a;
  const possibilisticMean = a + (beta - alpha) / 6;

  // Case 1: all-positive — lower bound (a - α) > 0
  if (a - alpha > 0) {
    const possibilisticMeanPositive = a + (beta - alpha) / 6;
    const positiveAreaFraction = 1.0;
    const rov = positiveAreaFraction * possibilisticMeanPositive;
    return { alpha, beta, positiveAreaFraction, possibilisticMeanPositive, possibilisticMean, rov, case: 'all-positive' };
  }

  // Case 4: all-negative — upper bound (a + β) ≤ 0
  if (a + beta <= 0) {
    return { alpha, beta, positiveAreaFraction: 0, possibilisticMeanPositive: 0, possibilisticMean, rov: 0, case: 'all-negative' };
  }

  // Case 2: straddle with a > 0 — (a - α) ≤ 0 < a
  if (a > 0) {
    const possibilisticMeanPositive = alpha === 0
      ? a + (beta - alpha) / 6
      : a + (beta - alpha) / 6 + Math.pow(alpha - a, 3) / (6 * alpha * alpha);
    const positiveAreaFraction = alpha === 0
      ? 1.0
      : 1 - Math.pow(alpha - a, 2) / (alpha * (alpha + beta));
    const rov = positiveAreaFraction * possibilisticMeanPositive;
    return { alpha, beta, positiveAreaFraction, possibilisticMeanPositive, possibilisticMean, rov, case: 'straddle-a-positive' };
  }

  // Case 3: straddle with a ≤ 0 < (a + β)
  const possibilisticMeanPositive = beta === 0
    ? 0
    : Math.pow(a + beta, 3) / (6 * beta * beta);
  const positiveAreaFraction = beta === 0
    ? 0
    : Math.pow(a + beta, 2) / (beta * (alpha + beta));
  const rov = positiveAreaFraction * possibilisticMeanPositive;
  return { alpha, beta, positiveAreaFraction, possibilisticMeanPositive, possibilisticMean, rov, case: 'straddle-a-negative' };
}
