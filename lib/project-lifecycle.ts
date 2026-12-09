import { calculateAllFinancials } from '@/lib/financial-calculator';
import { getGateForStage } from '@/lib/stage-gate-linker';
import type { PrismProject, StageGateStage } from '@/types/prism-project';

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
  return {
    ...edited,
    gateNumber,
    stageChangedAt: stageChanged ? now : edited.stageChangedAt,
    killedAt: statusChanged ? (edited.status === 'killed' ? now : undefined) : edited.killedAt,
    completedAt: statusChanged ? (edited.status === 'completed' ? now : undefined) : edited.completedAt,
    financials: calculateAllFinancials(edited.financials, gateNumber),
    updatedAt: now,
  };
}
