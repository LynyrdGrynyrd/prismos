import {
  DEBATE_ZONE_THRESHOLD,
  PRISM_CRITERIA,
  PS_REGRESSION_INTERCEPT,
  PS_REGRESSION_SLOPE,
  SUB_WEIGHTS,
  type Calculations,
  type Scenario,
} from '@/types/prism';

export function formatCurrency(num: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(num);
}

export function standardDeviation(values: number[]): number {
  if (values.length < 2) {
    return 0;
  }

  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;

  return Math.sqrt(
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1),
  );
}

export function calculateAllForScenario(scenario: Scenario): Calculations {
  const weightSum = PRISM_CRITERIA.reduce((sum, criterion) => sum + criterion.weight, 0);

  if (Math.abs(weightSum - 10) > 0.001) {
    console.error(`PRISM_CRITERIA weights must sum to 10, got ${weightSum.toFixed(4)}`);
    return scenario.calculations;
  }

  if (scenario.raters.length === 0) {
    return scenario.calculations;
  }

  const averageScores: Record<string, number> = {};

  PRISM_CRITERIA.forEach((criterion) => {
    criterion.subFactors.forEach((subFactor) => {
      const total = scenario.raters.reduce((sum, rater) => sum + (rater.scores[subFactor.id] ?? 0), 0);
      averageScores[subFactor.id] = total / scenario.raters.length;
    });
  });

  const mainScores: Record<string, number> = {};

  PRISM_CRITERIA.forEach((criterion) => {
    let weightedSum = 0;
    let totalWeight = 0;

    criterion.subFactors.forEach((subFactor, index) => {
      const subWeight = SUB_WEIGHTS[criterion.id][index];
      weightedSum += (averageScores[subFactor.id] ?? 0) * subWeight;
      totalWeight += subWeight;
    });

    mainScores[criterion.id] = totalWeight > 0 ? weightedSum / totalWeight : 0;
  });

  const totalScore = PRISM_CRITERIA.reduce(
    (sum, criterion) => sum + (mainScores[criterion.id] ?? 0) * criterion.weight,
    0,
  );

  const psRaw = PS_REGRESSION_SLOPE * totalScore - PS_REGRESSION_INTERCEPT;
  const ps = Math.max(0, Math.min(100, psRaw));
  const rate = scenario.financials.discountRate / 100;
  const pv = scenario.financials.cashFlows.reduce(
    (sum, cashFlow) => sum + cashFlow.value / Math.pow(1 + rate, cashFlow.year),
    0,
  );
  const ecv =
    (ps / 100) * pv -
    (scenario.financials.developmentCost + scenario.financials.commercializationCost);

  return {
    mainScores,
    totalScore,
    ps,
    pv,
    ecv,
  };
}

export function isInDebateZone(scoreA: number, scoreB: number): boolean {
  return Math.abs(scoreA - scoreB) <= DEBATE_ZONE_THRESHOLD;
}
