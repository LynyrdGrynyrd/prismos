import { calculateAllFinancials, type ProjectFinancials } from '@/modules/financials/model';
import { closingGate, openingGate } from './stage-gate-map';
import { PrismProjectStatusSchema, capProjectName, type PrismProject, type ProcessVariant, type StageGateStage } from './prism-project';

/**
 * A project's derived financials at `gateNumber` (its own gate by default). An AI-adoption
 * project keeps its PV but has no ECV of any kind (gate-specific, two-factor or agile), and so
 * no PI or risk-return ratio: Cooper describes ECV at RAPID Gates 2-4 but publishes no formula
 * for it (S-12). Every other track takes the gate-specific ECV.
 *
 * @see Cooper, R.G. (2026). "Driving Business Value: A Strategic Framework for AI Adoption and Deployment Success." IEEE EMR, early access.
 */
export function deriveFinancials(
  { financials, gateNumber, trackType }: Pick<PrismProject, 'financials' | 'gateNumber' | 'trackType'>,
  gate: number = gateNumber,
): ProjectFinancials {
  const derived = calculateAllFinancials(financials, gate);
  if (trackType !== 'ai-adoption') return derived;
  // No ECV of any kind: the two-factor and agile ECV, the risk-return ratio and PI all go too.
  const {
    productivityIndex: _productivityIndex,
    ecvTwoFactor: _ecvTwoFactor,
    ecvAgile: _ecvAgile,
    riskReturnRatio: _riskReturnRatio,
    ...rest
  } = derived;
  return { ...rest, ecv: null };
}

/** Product projects: every track but AI adoption, whose projects the product charts leave out (S-12). */
export function isProductProject(project: Pick<PrismProject, 'trackType'>): boolean {
  return project.trackType !== 'ai-adoption';
}

/**
 * The one rule for every "active" count: a project is active while it is still in the
 * pipeline, so on-hold and red-flag projects count and killed or completed ones don't.
 */
export function isActiveProject(project: Pick<PrismProject, 'status'>): boolean {
  return project.status !== 'killed' && project.status !== 'completed';
}

/**
 * The gate a review of the project decides: the gate that closes its stage (for a killed or
 * completed project, the stage it stopped in), else its last gate, as at post-launch. The gate
 * one-pager and the Value-Based Scorecard both read it.
 */
export function reviewedGate(project: Pick<PrismProject, 'processVariant' | 'stage' | 'gateNumber'>): number {
  return closingGate(project.processVariant, project.stage) ?? project.gateNumber;
}

/** The statuses `isActiveProject` counts, for a link to the projects an active count names. */
export const ACTIVE_PROJECT_STATUSES = PrismProjectStatusSchema.options.filter((status) => isActiveProject({ status }));

/**
 * The gate a project is at once its stage and process variant are these: the stored gate
 * stands until either changes, then it is the gate that opens the stage in the variant.
 */
export function nextGateNumber(
  project: Pick<PrismProject, 'stage' | 'gateNumber' | 'processVariant'>,
  stage: StageGateStage,
  variant: ProcessVariant = project.processVariant,
): number {
  return stage === project.stage && variant === project.processVariant ? project.gateNumber : openingGate(variant, stage);
}

/**
 * What holds after any edit to a project, whoever made it:
 * - a stage or process-variant change moves the gate to the one that opens the stage in that
 *   variant (stage-gate-map.ts), unless `gateEdited` says the edit set the gate on purpose; a
 *   stage change also records when;
 * - a status change into `killed` or `completed` records when, and a change out of
 *   one clears that date, so a restored or reopened project carries no stale date;
 * - a stage change out of post-launch clears the post-launch review flags
 *   (`postLaunchReviewComplete`, `hitRateMet`);
 * - financials are re-derived for the resulting gate (`deriveFinancials`), so stored PV, ECV
 *   and PI always match their inputs; a Monte Carlo summary keeps the gate it was run at, and counts only
 *   there (G-09), so undoing a gate decision makes it current again;
 * - `updatedAt` is `now`.
 */
export function settleProject(
  edited: PrismProject,
  before: PrismProject,
  now: string,
  { gateEdited = false }: { gateEdited?: boolean } = {},
): PrismProject {
  const stageChanged = edited.stage !== before.stage;
  const statusChanged = edited.status !== before.status;
  const moved = stageChanged || edited.processVariant !== before.processVariant;
  const gateNumber = moved && !gateEdited ? openingGate(edited.processVariant, edited.stage) : edited.gateNumber;
  const leftPostLaunch = stageChanged && before.stage === 'post-launch';
  const { stageChangedAt, killedAt, completedAt, postLaunchReviewComplete, hitRateMet, ...rest } = edited;
  // A summary saved before it carried a gate was run at the gate the project leaves.
  const { monteCarlo } = edited.financials;
  const financials =
    monteCarlo !== undefined && monteCarlo.gateNumber === undefined && gateNumber !== before.gateNumber
      ? { ...edited.financials, monteCarlo: { ...monteCarlo, gateNumber: before.gateNumber } }
      : edited.financials;
  const nextStageChangedAt = stageChanged ? now : stageChangedAt;
  const nextKilledAt = statusChanged ? (edited.status === 'killed' ? now : undefined) : killedAt;
  const nextCompletedAt = statusChanged ? (edited.status === 'completed' ? now : undefined) : completedAt;
  return {
    ...rest,
    name: capProjectName(rest.name),
    gateNumber,
    ...(nextStageChangedAt === undefined ? {} : { stageChangedAt: nextStageChangedAt }),
    ...(nextKilledAt === undefined ? {} : { killedAt: nextKilledAt }),
    ...(nextCompletedAt === undefined ? {} : { completedAt: nextCompletedAt }),
    ...(leftPostLaunch || postLaunchReviewComplete === undefined ? {} : { postLaunchReviewComplete }),
    ...(leftPostLaunch || hitRateMet === undefined ? {} : { hitRateMet }),
    financials: deriveFinancials({ financials, gateNumber, trackType: edited.trackType }),
    updatedAt: now,
  };
}
