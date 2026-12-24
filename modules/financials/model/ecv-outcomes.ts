import { calculateEcvForGate, ecvInputs, type EcvInputs } from './financial-calculator';
import type { ProjectFinancials } from './project-financials';

/** One way the project can end, with its chance and what it is worth from today. */
export interface EcvOutcome {
  ending: 'feasibility' | 'development' | 'testing' | 'market' | 'success';
  probability: number;
  value: number;
}

/**
 * The endings the ECV averages over, from the first that can go wrong to success: a stage that fails
 * loses what was spent up to it, a product that fails in the market loses every cost ahead, and one
 * that succeeds earns the payoff less those costs. Their probabilities add to 1 and their mean is the
 * gate's ECV, so this is Cooper's formula written out, not a second estimate. Null where there is no ECV.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B (the decision tree behind the gate formulas).
 */
export function ecvOutcomes(financials: ProjectFinancials, gate: number): EcvOutcome[] | null {
  if (financials.ecv === null || gate < 2 || gate > 5) return null;
  const { s, pc, pd, pv, pf, c, v, d, f } = ecvInputs(financials, gate);
  const steps = [
    { ending: 'feasibility', firstGate: 2, cost: f, chance: pf },
    { ending: 'development', firstGate: 3, cost: d, chance: pd },
    { ending: 'testing', firstGate: 4, cost: v, chance: pv },
    { ending: 'market', firstGate: 5, cost: c, chance: pc },
  ] as const;
  const outcomes: EcvOutcome[] = [];
  let reached = 1;
  let spent = 0;
  for (const { ending, firstGate, cost, chance } of steps) {
    if (gate > firstGate) continue;
    spent += cost;
    outcomes.push({ ending, probability: reached * (1 - chance), value: 0 - spent });
    reached *= chance;
  }
  return [...outcomes, { ending: 'success', probability: reached, value: s - spent }];
}

/** The chance the project gets through every stage ahead of `gate` and then succeeds in the market. */
export function chanceOfSuccess(financials: ProjectFinancials, gate: number): number {
  const { pc, pd, pv, pf } = ecvInputs(financials, gate);
  return pc * (gate <= 4 ? pv : 1) * (gate <= 3 ? pd : 1) * (gate <= 2 ? pf : 1);
}

/** The chance that the project earns more than it still costs. */
export function chanceOfGain(outcomes: readonly EcvOutcome[]): number {
  return outcomes.reduce((sum, { probability, value }) => (value > 0 ? sum + probability : sum), 0);
}

/** A chance as a whole percent. One that is not certain never reads as 0% or 100%. */
export function formatChance(probability: number): string {
  if (probability > 0 && probability < 0.005) return '<1%';
  // The parts of a certain outcome add up to 1 only to within a rounding error.
  if (probability < 1 - 1e-9 && probability > 0.995) return '>99%';
  return `${Math.round(probability * 100)}%`;
}

/**
 * The chance the project ends below $0, and the most it can then lose; null when it cannot. The text
 * is what the chance of a gain leaves of 100%, so the two add up on screen, unless an ending breaks
 * even: a stage that fails with nothing left to spend loses nothing.
 */
export function chanceOfLoss(outcomes: readonly EcvOutcome[]): { text: string; most: number } | null {
  const losses = outcomes.filter(({ probability, value }) => probability > 0 && value < 0);
  if (losses.length === 0) return null;
  const loss = losses.reduce((sum, { probability }) => sum + probability, 0);
  const gain = chanceOfGain(outcomes);
  const addsUp = Math.abs(gain + loss - 1) < 1e-9 && loss >= 0.005 && gain >= 0.005;
  return {
    text: addsUp ? `${100 - Math.round(gain * 100)}%` : formatChance(loss),
    most: Math.max(...losses.map(({ value }) => -value)),
  };
}

/** The value of `input` at which the ECV is 0, with every other input as it is; null when no value in range does it. */
function breakEven(inputs: EcvInputs, gate: number, input: 'pc' | 's'): number | null {
  // The ECV is a straight line in either input, so two points give the crossing.
  const at = (value: number) => calculateEcvForGate(gate, { ...inputs, [input]: value });
  const [zero, one] = [at(0), at(1)];
  if (zero === null || one === null || one === zero) return null;
  const crossing = -zero / (one - zero);
  return crossing >= 0 && (input === 's' || crossing <= 1) ? crossing : null;
}

/**
 * What the answer rests on: how low the chance of commercial success and the payoff can go before the
 * ECV is 0, and what waiting a year costs. A year's wait moves the payoff and the launch cost, which the
 * ECV values at launch, one more year away. A PrismOS reading of the gate formula, not a Cooper method.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B (the gate formulas).
 */
export function ecvSensitivity(
  financials: ProjectFinancials,
  gate: number,
): { breakEvenPc: number | null; breakEvenPayoff: number | null; ecvAfterYearsWait: (years: number) => number | null } | null {
  if (financials.ecv === null) return null;
  const inputs = ecvInputs(financials, gate);
  return {
    breakEvenPc: breakEven(inputs, gate, 'pc'),
    breakEvenPayoff: breakEven(inputs, gate, 's'),
    ecvAfterYearsWait: (years) => {
      const discount = Math.pow(1 + financials.discountRate, years);
      return calculateEcvForGate(gate, { ...inputs, s: inputs.s / discount, c: inputs.c / discount });
    },
  };
}
