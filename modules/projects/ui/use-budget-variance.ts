import { useMemo } from 'react';
import { useStore } from '@/composition/store';
import { calculateBudgetVariance, calculatePortfolioBudgetHealth } from '@/modules/projects/model/budget-variance';

export function useProjectBudgetVariance(projectId: string) {
  const project = useStore(s => s.prismProjects.find(p => p.id === projectId));
  return useMemo(() => project ? calculateBudgetVariance(project) : null, [project]);
}

export function usePortfolioBudgetHealth() {
  const projects = useStore(s => s.prismProjects);
  return useMemo(() => calculatePortfolioBudgetHealth(projects), [projects]);
}
