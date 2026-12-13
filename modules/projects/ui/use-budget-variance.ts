import { useMemo } from 'react';
import { useStore } from '@/composition/store';
import { calculateBudgetVariance } from '@/modules/projects/model/budget-variance';

export function useProjectBudgetVariance(projectId: string) {
  const project = useStore(s => s.prismProjects.find(p => p.id === projectId));
  return useMemo(() => project ? calculateBudgetVariance(project) : null, [project]);
}
