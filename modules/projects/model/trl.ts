import type { PrismProject } from './prism-project';

/** Each TRL with its short description, for the TRL pickers. */
export const TRL_DESCRIPTIONS = [
  { level: 1, label: 'Basic principles observed' },
  { level: 2, label: 'Concept formulated' },
  { level: 3, label: 'Proof of concept' },
  { level: 4, label: 'Lab validation' },
  { level: 5, label: 'Relevant environment validation' },
  { level: 6, label: 'Prototype demo' },
  { level: 7, label: 'System prototype in operational environment' },
  { level: 8, label: 'System complete and qualified' },
  { level: 9, label: 'Proven in operation' },
] as const;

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
