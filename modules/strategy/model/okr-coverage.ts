import type { PrismProject } from '@/modules/projects/model';
import { isActiveProject } from '@/modules/projects/model';
import type { Okr } from './objectives';

/**
 * The active projects linked to each OKR, in settings order, and their ECV
 * (a project with no ECV yet counts as a project and adds $0).
 */
export function calculateOkrCoverage(
  projects: PrismProject[],
  okrs: Okr[],
): { okr: Okr; projectCount: number; ecv: number }[] {
  const active = projects.filter(isActiveProject);
  return okrs.map((okr) => {
    const linked = active.filter((p) => p.okrIds?.includes(okr.id));
    return {
      okr,
      projectCount: linked.length,
      ecv: linked.reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0),
    };
  });
}
