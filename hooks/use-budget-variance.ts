import { useMemo } from 'react';
import { useStore } from '@/store';
import { calculateBudgetVariance, calculatePortfolioBudgetHealth } from '@/lib/budget-variance';

export function useProjectBudgetVariance(projectId: string) {
  const project = useStore(s => s.prismProjects.find(p => p.id === projectId));
  return useMemo(() => project ? calculateBudgetVariance(project) : null, [project]);
}

export function usePortfolioBudgetHealth() {
  const projects = useStore(s => s.prismProjects);
  return useMemo(() => calculatePortfolioBudgetHealth(projects), [projects]);
}
