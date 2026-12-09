import type { PrismProject } from '@/types/prism-project';
import type { BudgetVarianceSummary, PortfolioBudgetHealth } from '@/types/budget-tracking';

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

export function calculatePortfolioBudgetHealth(projects: PrismProject[]): PortfolioBudgetHealth {
  const summaries = projects.map(calculateBudgetVariance);

  let totalPlanned = 0;
  let totalActual = 0;
  let overBudgetCount = 0;
  let underBudgetCount = 0;
  let onBudgetCount = 0;
  let noDataCount = 0;

  for (const s of summaries) {
    if (s.totalPlanned != null) totalPlanned += s.totalPlanned;
    if (s.totalActual != null) totalActual += s.totalActual;
    if (s.status === 'over-budget') overBudgetCount++;
    else if (s.status === 'under-budget') underBudgetCount++;
    else if (s.status === 'on-budget') onBudgetCount++;
    else noDataCount++;
  }

  const portfolioVariancePercent =
    totalPlanned !== 0 ? ((totalActual - totalPlanned) / totalPlanned) * 100 : null;

  return {
    totalPlanned,
    totalActual,
    overBudgetCount,
    underBudgetCount,
    onBudgetCount,
    noDataCount,
    portfolioVariancePercent,
  };
}
