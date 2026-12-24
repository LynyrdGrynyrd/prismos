/** The people who score a project with PRISM: who they are, and how each one's card is named. */

import type { PrismRater } from '@/modules/projects/model';

/** The longest name a rater can be given. */
export const RATER_NAME_MAX = 80;

/** What PrismOS called every first rater before raters had names; stored scorecards still say it. */
const OLD_DEFAULT_NAME = 'Primary Rater';

/** The people, in order, without the AI runs, which vote in the AI jury. */
export function teamRaters(raters: readonly PrismRater[]): PrismRater[] {
  return raters.filter((rater) => rater.type === 'human');
}

/** Whether nobody has said whose card this is yet. */
export function isUnnamed(rater: Pick<PrismRater, 'name'>): boolean {
  return rater.name.trim() === '' || rater.name === OLD_DEFAULT_NAME;
}

/** A rater's name as shown; one without a name goes by place among the people, "Rater 1". */
export function raterLabel(rater: PrismRater, raters: readonly PrismRater[]): string {
  if (!isUnnamed(rater)) return rater.name;
  return `Rater ${teamRaters(raters).findIndex((candidate) => candidate.id === rater.id) + 1}`;
}

/** Why a name can't be a rater's, or null when it can. `ownId` is the rater being renamed. */
export function raterNameError(name: string, raters: readonly PrismRater[], ownId?: string): string | null {
  const wanted = name.trim().toLowerCase();
  if (wanted === '') return 'Enter a name';
  const taken = teamRaters(raters).find((rater) => rater.id !== ownId && rater.name.trim().toLowerCase() === wanted);
  return taken ? `${taken.name} is already on the list` : null;
}
