import type { PrismProject } from './prism-project';
import type { BudgetVarianceSummary } from './budget-tracking';

function sumRecord(record: Record<string, number>): number {
  return Object.values(record).reduce((acc, v) => acc + v, 0);
}

export function calculateBudgetVariance(project: PrismProject): BudgetVarianceSummary {
  const { plannedCostByStage, actualCostByStage } = project.financials;

  if (plannedCostByStage == null || actualCostByStage == null) {
    return {
      projectId: project.id,
      totalPlanned: null,
      totalActual: null,
      varianceAbsolute: null,
      variancePercent: null,
      status: 'no-data',
    };
  }

  const totalPlanned = sumRecord(plannedCostByStage);
  const totalActual = sumRecord(actualCostByStage);
  const varianceAbsolute = totalActual - totalPlanned;
  const variancePercent = totalPlanned !== 0 ? (varianceAbsolute / totalPlanned) * 100 : null;

  let status: BudgetVarianceSummary['status'];
  if (variancePercent == null) {
    status = 'no-data';
  } else if (Math.abs(variancePercent) <= 5) {
    status = 'on-budget';
  } else if (variancePercent > 5) {
    status = 'over-budget';
  } else {
    status = 'under-budget';
  }

  return { projectId: project.id, totalPlanned, totalActual, varianceAbsolute, variancePercent, status };
}
