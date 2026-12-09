import { calculateAllFinancials } from '@/modules/financials/model';
import { getGateForStage } from './stage-gate-linker';
import type { PrismProject, StageGateStage } from './prism-project';

/**
 * The one rule for every "active" count: a project is active while it is still in the
 * pipeline, so on-hold and red-flag projects count and killed or completed ones don't.
 */
export function isActiveProject(project: Pick<PrismProject, 'status'>): boolean {
  return project.status !== 'killed' && project.status !== 'completed';
}

/** The gate a project is at once its stage is `stage`: the stored gate stands until the stage changes. */
export function nextGateNumber(project: Pick<PrismProject, 'stage' | 'gateNumber'>, stage: StageGateStage): number {
  return stage === project.stage ? project.gateNumber : getGateForStage(stage);
}

/**
 * What holds after any edit to a project, whoever made it:
 * - a stage change moves the gate to that stage's gate (unless the edit set the gate too)
 *   and records when the stage changed;
 * - a status change into `killed` or `completed` records when, and a change out of
 *   one clears that date, so a restored or reopened project carries no stale date;
 * - financials are re-derived for the resulting gate, so stored PV, ECV and PI always
 *   match their inputs;
 * - `updatedAt` is `now`.
 */
export function settleProject(edited: PrismProject, before: PrismProject, now: string): PrismProject {
  const stageChanged = edited.stage !== before.stage;
  const statusChanged = edited.status !== before.status;
  const gateNumber =
    stageChanged && edited.gateNumber === before.gateNumber ? nextGateNumber(before, edited.stage) : edited.gateNumber;
  const { stageChangedAt, killedAt, completedAt, ...rest } = edited;
  const nextStageChangedAt = stageChanged ? now : stageChangedAt;
  const nextKilledAt = statusChanged ? (edited.status === 'killed' ? now : undefined) : killedAt;
  const nextCompletedAt = statusChanged ? (edited.status === 'completed' ? now : undefined) : completedAt;
  return {
    ...rest,
    gateNumber,
    ...(nextStageChangedAt === undefined ? {} : { stageChangedAt: nextStageChangedAt }),
    ...(nextKilledAt === undefined ? {} : { killedAt: nextKilledAt }),
    ...(nextCompletedAt === undefined ? {} : { completedAt: nextCompletedAt }),
    financials: calculateAllFinancials(edited.financials, gateNumber),
    updatedAt: now,
  };
}
