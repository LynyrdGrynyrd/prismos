import type { PrismProject } from '@/modules/projects/model';
import { isActiveProject } from '@/modules/projects/model';
import type { Objective } from './objectives';

/**
 * The active projects linked to each objective, in the order given, and their ECV
 * (a project with no ECV yet counts as a project and adds $0).
 */
export function calculateOkrCoverage(
  projects: PrismProject[],
  objectives: Objective[],
): { objective: Objective; projectCount: number; ecv: number }[] {
  const active = projects.filter(isActiveProject);
  return objectives.map((objective) => {
    const linked = active.filter((p) => p.okrIds?.includes(objective.id));
    return {
      objective,
      projectCount: linked.length,
      ecv: linked.reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0),
    };
  });
}
