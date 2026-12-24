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

/** The signed-in member who scores, in DB mode; one browser shared by the team has none. */
export interface ScoringMember {
  id: string;
  name: string;
  /** Whether their role changes the project itself, so also cards of people without an account. */
  mayEdit: boolean;
}

/**
 * The rater this person scores as. A member is their own; one who may edit goes on with a card that has
 * neither an account nor a name, whose scores came from before accounts. On a shared browser it is
 * the first person on the list.
 */
export function ownRater(raters: readonly PrismRater[], member: ScoringMember | null): PrismRater | undefined {
  const people = teamRaters(raters);
  if (!member) return people[0];
  return people.find((rater) => rater.userId === member.id) ?? (member.mayEdit ? people.find((rater) => rater.userId === undefined && isUnnamed(rater)) : undefined);
}

/** Whether scores may go on a card: a member's card is theirs alone, and one without an account takes a role that edits. */
export function mayScoreCard(rater: PrismRater, member: ScoringMember | null): boolean {
  if (!member) return true;
  return rater.userId === undefined ? member.mayEdit : rater.userId === member.id;
}
