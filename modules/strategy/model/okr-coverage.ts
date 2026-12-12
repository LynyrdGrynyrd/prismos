import type { PrismProject } from '@/modules/projects/model';
import { isActiveProject } from '@/modules/projects/model';
import type { Objective } from './objectives';

type Links = Pick<PrismProject, 'okrIds' | 'keyResultIds'>;

/**
 * Whether a project serves an objective (S-07): it names the objective, or one of the objective's
 * key results. Ids that match nothing, such as a key result since removed, are ignored.
 */
export function servesObjective(project: Links, objective: Pick<Objective, 'id' | 'keyResults'>): boolean {
  if (project.okrIds?.includes(objective.id)) return true;
  const resultIds = project.keyResultIds;
  return resultIds !== undefined && objective.keyResults.some((kr) => resultIds.includes(kr.id));
}

/**
 * The objectives a project serves, in their order, each with the key results it serves in
 * brackets: "Grow circular-economy sales (New-product sales …)", "Qualify faster".
 */
export function okrLabels(project: Links, objectives: Objective[]): string[] {
  return objectives
    .filter((objective) => servesObjective(project, objective))
    .map((objective) => {
      const results = objective.keyResults.filter((kr) => project.keyResultIds?.includes(kr.id)).map((kr) => kr.title);
      return results.length === 0 ? objective.title : `${objective.title} (${results.join(', ')})`;
    });
}

/**
 * The active projects serving each objective (`servesObjective`), in the order given, and their ECV
 * (a project with no ECV yet counts as a project and adds $0).
 */
export function calculateOkrCoverage(
  projects: PrismProject[],
  objectives: Objective[],
): { objective: Objective; projectCount: number; ecv: number }[] {
  const active = projects.filter(isActiveProject);
  return objectives.map((objective) => {
    const linked = active.filter((p) => servesObjective(p, objective));
    return {
      objective,
      projectCount: linked.length,
      ecv: linked.reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0),
    };
  });
}
