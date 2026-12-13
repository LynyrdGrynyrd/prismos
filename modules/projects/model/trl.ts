import type { PrismProject } from './prism-project';

/**
 * How many levels MRL trails TRL by, when the gap is 2 or more; otherwise null, as it is
 * when no MRL is set. The threshold of 2 is a PrismOS convention (owner, 2026-12-09);
 * report 28 suggests 3.
 *
 * @see docs/research/28-technology-readiness-levels.md §3.2, the TRL-MRL gap.
 */
export function mrlLag(project: Pick<PrismProject, 'trl' | 'mrl'>): number | null {
  if (project.mrl === undefined) return null;
  const lag = project.trl - project.mrl;
  return lag >= 2 ? lag : null;
}
