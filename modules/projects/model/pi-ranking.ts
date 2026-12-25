import { STAGE_COSTS, costsNotEntered, isOverEstimate } from '@/modules/financials/model';
import { NO_VALUE, formatResources } from '@/shared/lib/format-utils';
import { chancesUntouched } from './new-project';
import type { PrismProject } from './prism-project';
import { ecvGate, noEcvReason } from './project-lifecycle';
import { getStageLabel } from './stage-gate-linker';

export interface NoRank {
  kind: 'no-ecv' | 'person-days' | 'no-costs' | 'over-estimate' | 'chances-not-entered';
  /** The words every screen shows for it. */
  reason: string;
}

/**
 * Why a project's PI cannot rank against the others', or null when it can. The review pack, the
 * pipeline's PI sort and the optimizers all read it, so no project looks better on one of them for a
 * figure nobody can check: dollars rank only against dollars, a stage that has outspent its estimate
 * counts its rest as free (`costsAhead`), so does a cost still ahead that nobody entered, and an ECV
 * on the starting chances is nobody's estimate.
 *
 * @see Cooper, R.G. & Sommer, A.F. (2023). "Dynamic Portfolio Management for New Product Development." Research-Technology Management, 66(3), 19–31 (rank by PI until resources run out).
 */
export function noRank(project: Pick<PrismProject, 'financials' | 'gateNumber' | 'stage' | 'trackType' | 'processVariant'>): NoRank | null {
  const { financials, stage, processVariant } = project;
  if (financials.ecv === null) return { kind: 'no-ecv', reason: noEcvReason(project) ?? 'No ECV' };
  if (financials.resourcesRemainingUnit !== 'dollars') return { kind: 'person-days', reason: 'Counted in person-days, not dollars' };
  const missing = missingCosts(project);
  if (missing !== null) return { kind: 'no-costs', reason: missing };
  if (isOverEstimate(financials, stage)) return { kind: 'over-estimate', reason: `${getStageLabel(stage, processVariant)} is over its estimate` };
  if (chancesUntouched(financials)) return { kind: 'chances-not-entered', reason: 'Chances of success not entered' };
  return null;
}

/** Which costs still ahead nobody has entered ("Testing cost not entered"), or null when each has a figure. */
export function missingCosts(project: Pick<PrismProject, 'financials' | 'gateNumber' | 'stage'>, gate: number = ecvGate(project)): string | null {
  if (project.stage === 'post-launch') return null;
  const missing = costsNotEntered(project.financials, gate).map(({ name }) => name);
  if (missing.length === 0) return null;
  if (missing.length === 1) return `${missing[0]} cost not entered`;
  if (missing.length === STAGE_COSTS.filter(({ lastGate }) => gate <= lastGate).length) return 'Costs not entered';
  return `${missing.slice(0, -1).join(', ')} and ${missing.at(-1)} costs not entered`;
}

/** The investment still to be made, of a project derived at `gate`. With costs that nobody has entered, nothing ahead is unknown, not $0. */
export function remainingText(project: Pick<PrismProject, 'financials' | 'gateNumber' | 'stage'>, gate: number = ecvGate(project)): string {
  const { resourcesRemaining, resourcesRemainingUnit } = project.financials;
  const unknown = resourcesRemainingUnit === 'dollars' && resourcesRemaining === 0 && missingCosts(project, gate) !== null;
  return unknown ? NO_VALUE : formatResources(resourcesRemaining, resourcesRemainingUnit);
}

/** Said beside a ranking: the ECV and PI in it leave out the wait before a later launch. */
export const VALUES_ASSUME_NOW = 'ECV and PI assume the work goes ahead now. A later launch is worth less: each project’s Financials page says how much.';

/**
 * A project's PI, and where it stands in a ranking by PI: the PI itself, Infinity when the project is
 * worth something and asks for nothing more, null without a rank.
 */
export function piStanding(project: Parameters<typeof noRank>[0]): { pi: number | null; order: number | null; noRank: NoRank | null } {
  const { productivityIndex, ecv, resourcesRemaining } = project.financials;
  const pi = productivityIndex ?? (ecv !== null && resourcesRemaining > 0 ? ecv / resourcesRemaining : null);
  const why = noRank(project);
  const paidFor = resourcesRemaining === 0 && ecv !== null && ecv > 0;
  return { pi, order: why !== null ? null : paidFor ? Infinity : pi, noRank: why };
}

/** Compares two numbers for a sort, such as two standings: one that is missing comes last in either direction. */
export function compareNullLast(a: number | null, b: number | null, direction: 'asc' | 'desc'): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return direction === 'asc' ? a - b : b - a;
}
