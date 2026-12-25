import { STAGES } from './stage-gate-map';
import type { PrismProject } from './prism-project';
import type { BudgetVarianceSummary } from './budget-tracking';

/** Within 5% of plan is on budget (PrismOS convention). */
const ON_BUDGET_PERCENT = 5;

/**
 * Actual spend against plan, over the stages that can be compared: those the project has finished,
 * and the one it is in once that has spent more than its whole plan. A stage still running below its
 * plan says nothing yet, and counting its unspent money would hide an overrun in the stages before it.
 */
export function calculateBudgetVariance({ id, stage, status, financials }: PrismProject): BudgetVarianceSummary {
  const { plannedCostByStage = {}, actualCostByStage = {} } = financials;
  const current = STAGES.indexOf(stage);
  const compared = STAGES.filter((s, i) => {
    const planned = plannedCostByStage[s];
    const actual = actualCostByStage[s];
    if (planned === undefined || actual === undefined) return false;
    return i < current || status === 'completed' || (i === current && actual > planned);
  });

  const totalPlanned = compared.reduce((sum, s) => sum + (plannedCostByStage[s] ?? 0), 0);
  const totalActual = compared.reduce((sum, s) => sum + (actualCostByStage[s] ?? 0), 0);
  if (totalPlanned === 0) {
    return { projectId: id, stages: compared, totalPlanned: null, totalActual: null, varianceAbsolute: null, variancePercent: null, status: 'no-data' };
  }
  const varianceAbsolute = totalActual - totalPlanned;
  const variancePercent = (varianceAbsolute / totalPlanned) * 100;
  return {
    projectId: id,
    stages: compared,
    totalPlanned,
    totalActual,
    varianceAbsolute,
    variancePercent,
    status: Math.abs(variancePercent) <= ON_BUDGET_PERCENT ? 'on-budget' : variancePercent > 0 ? 'over-budget' : 'under-budget',
  };
}
