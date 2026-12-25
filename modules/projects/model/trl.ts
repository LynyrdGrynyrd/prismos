import { NO_VALUE } from '@/shared/lib/format-utils';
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
 * Each MRL with its short description, for the MRL picker.
 *
 * @see U.S. Department of Defense, Manufacturing Readiness Level (MRL) Deskbook.
 * @see docs/research/sources/trl-dod-mrl-irl-definitions.md
 */
export const MRL_DESCRIPTIONS = [
  { level: 1, label: 'Basic manufacturing implications identified' },
  { level: 2, label: 'Manufacturing concepts identified' },
  { level: 3, label: 'Manufacturing proof of concept developed' },
  { level: 4, label: 'Capability to produce in lab environment' },
  { level: 5, label: 'Prototype components in production-relevant environment' },
  { level: 6, label: 'Prototype system in production-relevant environment' },
  { level: 7, label: 'Systems in production-representative environment' },
  { level: 8, label: 'Pilot line demonstrated; ready for low-rate production' },
  { level: 9, label: 'Low-rate production demonstrated' },
  { level: 10, label: 'Full-rate production demonstrated' },
] as const;

/**
 * How many levels MRL trails TRL by, when the gap is 2 or more; otherwise null, as it is
 * when either is not set. The threshold of 2 is a PrismOS convention (owner, 2026-12-09);
 * report 28 suggests 3.
 *
 * @see docs/research/28-technology-readiness-levels.md §3.2, the TRL-MRL gap.
 */
export function mrlLag(project: Pick<PrismProject, 'trl' | 'mrl'>): number | null {
  if (project.trl === undefined || project.mrl === undefined) return null;
  const lag = project.trl - project.mrl;
  return lag >= 2 ? lag : null;
}

/** The readiness levels as every screen shows them: "TRL 7 · MRL 6", with — for a TRL nobody set. */
export function readinessText({ trl, mrl }: Pick<PrismProject, 'trl' | 'mrl'>): string {
  if (mrl === undefined) return trl === undefined ? NO_VALUE : `TRL ${trl}`;
  return `TRL ${trl ?? NO_VALUE} · MRL ${mrl}`;
}
