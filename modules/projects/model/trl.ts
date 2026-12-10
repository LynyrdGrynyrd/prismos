import type { PrismProject } from './prism-project';

/**
 * Technology Readiness Level labels (1-9).
 * TRL field on PrismProject must be stored as number (1-9), not string.
 *
 * @see ISO 16290:2013. Space TRL definitions.
 * @see Cooper, R.G. (2025). Complementary frameworks for the stage-gate process.
 */
export const TRL_LABELS: Record<number, string> = {
  1: 'Basic principles observed',
  2: 'Technology concept formulated',
  3: 'Experimental proof of concept',
  4: 'Technology validated in lab',
  5: 'Technology validated in relevant environment',
  6: 'Technology demonstrated in relevant environment',
  7: 'System prototype in operational environment',
  8: 'System complete and qualified',
  9: 'Actual system proven in operational environment',
};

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
