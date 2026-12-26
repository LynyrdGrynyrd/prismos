import type { ProjectFinancials } from './project-financials';

/**
 * The four costs in the ECV formulas, each with its name and letter there, the stage that spends it
 * and the last gate at which it is still ahead. Gate 5 opens Launch, so only C is ahead there.
 */
export const STAGE_COSTS = [
  { stage: 'business-case', name: 'Feasibility', letter: 'F', field: 'feasibilityCost', lastGate: 2 },
  { stage: 'development', name: 'Development', letter: 'D', field: 'devCost', lastGate: 3 },
  { stage: 'testing', name: 'Testing', letter: 'V', field: 'validationCost', lastGate: 4 },
  { stage: 'launch', name: 'Launch', letter: 'C', field: 'commercializationCost', lastGate: 5 },
] as const;

type CostField = (typeof STAGE_COSTS)[number]['field'];
type CostInputs = Pick<ProjectFinancials, CostField | 'actualCostByStage'>;
type CostEstimates = Pick<ProjectFinancials, CostField | 'zeroCosts'>;

/**
 * What is still to be spent at `gate`: each cost that its formula counts, less what that stage has
 * already spent. Money spent is sunk, so it leaves the ECV and the PI the day it is spent, not when
 * the next gate passes. A stage that has spent its whole estimate has nothing ahead: raise the
 * estimate when it needs more.
 *
 * @see Cooper, R.G. (2019). "Expected Commercial Value of New-Product Projects." bobcooper.ca, pp. 8-9 (sunk costs are excluded; PI divides by the investment yet to be made).
 */
export function costsAhead(financials: CostInputs, gate: number): Record<CostField, number> & { total: number } {
  const left = { feasibilityCost: 0, devCost: 0, validationCost: 0, commercializationCost: 0 };
  let total = 0;
  for (const { stage, field, lastGate } of STAGE_COSTS) {
    if (gate > lastGate) continue;
    left[field] = Math.max(0, financials[field] - (financials.actualCostByStage?.[stage] ?? 0));
    total += left[field];
  }
  return { ...left, total };
}

/** A stage's estimate as entered; null when nobody has, which `costsAhead` still counts as $0. */
export function enteredCost(financials: CostEstimates, field: CostField): number | null {
  return financials[field] > 0 || financials.zeroCosts?.includes(field) ? financials[field] : null;
}

/** The edit that enters a stage's estimate, $0 included, or with null clears it. */
export function withCost(financials: CostEstimates, field: CostField, amount: number | null): Partial<CostEstimates> {
  const { zeroCosts = [] } = financials;
  const others = zeroCosts.filter((zero) => zero !== field);
  const next = amount === 0 ? [...others, field] : others;
  return { [field]: amount ?? 0, ...(next.length !== zeroCosts.length && { zeroCosts: next }) };
}

/** A record of amounts by stage with one set; null drops the stage, so an amount nobody entered is absent, not $0. */
export function withStageAmount(record: Record<string, number> | undefined, stage: (typeof STAGE_COSTS)[number]['stage'], amount: number | null): Record<string, number> {
  const { [stage]: _before, ...rest } = record ?? {};
  return amount === null ? rest : { ...rest, [stage]: amount };
}

/** The costs still ahead at `gate` that nobody has entered. The ECV counts them as free, so it and the PI look better than they are. */
export function costsNotEntered(financials: CostEstimates, gate: number): (typeof STAGE_COSTS)[number][] {
  return STAGE_COSTS.filter(({ field, lastGate }) => gate <= lastGate && enteredCost(financials, field) === null);
}

/**
 * Whether `stage` has spent more than its estimate. While that stage is under way, what it still needs
 * is unknown and `costsAhead` counts it as free, so the ECV and the PI look better than they are.
 */
export function isOverEstimate(financials: CostInputs, stage: string): boolean {
  const cost = STAGE_COSTS.find((c) => c.stage === stage);
  return cost !== undefined && (financials.actualCostByStage?.[stage] ?? 0) > financials[cost.field];
}

/**
 * The same project with the money it has spent put back into its costs, as when its last gate valued
 * it. A plan agreed at a gate compares with this: against the ECV from today, a project always looks
 * better the more it has spent. A stage that overran counts what it spent, not its estimate.
 */
export function beforeSpending(financials: ProjectFinancials): ProjectFinancials {
  const { actualCostByStage, ...rest } = financials;
  for (const { stage, field } of STAGE_COSTS) rest[field] = Math.max(rest[field], actualCostByStage?.[stage] ?? 0);
  return rest;
}
