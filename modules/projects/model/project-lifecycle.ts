import { calculateAllFinancials, type ProjectFinancials } from '@/modules/financials/model';
import { closingGate, openingGate } from './stage-gate-map';
import { PrismProjectStatusSchema, capProjectName, type PrismProject, type ProcessVariant, type StageGateStage } from './prism-project';

/** From Development on, the full process's gate that opens the stage: everything before it is done. */
const GATE_THAT_OPENS: Partial<Record<StageGateStage, number>> = { development: 3, testing: 4, launch: 5, 'post-launch': 5 };

/**
 * The gate whose ECV formula fits what is still ahead of the project. It is `gateNumber`, except
 * where a variant holds no gate at a stage the money has moved past: Lite opens Testing with no
 * gate, and XPress opens Testing and Launch with none. There a stage already finished must not be
 * charged, or its risk counted, again. RAPID numbers its gates one lower, so its Development is
 * floored too: an AI-adoption project has no ECV, but its costs still ahead fill the strategic buckets.
 */
export function ecvGate({ gateNumber, stage }: Pick<PrismProject, 'gateNumber' | 'stage'>): number {
  return Math.max(gateNumber, GATE_THAT_OPENS[stage] ?? 1);
}

/**
 * A project's derived financials at the gate that fits its stage (`ecvGate`), or at `gate`. An AI-adoption
 * project keeps its PV but has no ECV of any kind (gate-specific, two-factor or agile), and so
 * no PI or risk-return ratio: Cooper describes ECV at RAPID Gates 2-4 but publishes no formula
 * for it. Neither has a product that is launched: its costs are spent and its market has answered, so
 * there is nothing left to fund. Every other project takes the gate-specific ECV.
 *
 * @see Cooper, R.G. (2026). "Driving Business Value: A Strategic Framework for AI Adoption and Deployment Success." IEEE EMR, early access.
 */
export function deriveFinancials(
  project: Pick<PrismProject, 'financials' | 'gateNumber' | 'stage' | 'trackType'>,
  gate: number = ecvGate(project),
): ProjectFinancials {
  const { financials, stage } = project;
  const derived = calculateAllFinancials(financials, gate);
  const launched = stage === 'post-launch';
  if (isProductProject(project) && !launched) return derived;
  // No ECV of any kind: the risk-return ratio and PI go too.
  const { productivityIndex: _productivityIndex, riskReturnRatio: _riskReturnRatio, ...rest } = derived;
  return { ...rest, ecv: null, ...(launched && rest.resourcesRemainingUnit === 'dollars' ? { resourcesRemaining: 0 } : {}) };
}

/** Said where an ECV or a PI would show for an AI-adoption project, which has neither. */
export const AI_ADOPTION_NO_ECV = 'Not computed for AI-adoption projects';

/**
 * Why a project has no ECV at `gate`, in the words every screen shows in its place; null when it has
 * one. Never $0: a value nobody can compute yet is not a value of nothing.
 */
export function noEcvReason(
  project: Pick<PrismProject, 'financials' | 'gateNumber' | 'stage' | 'trackType'>,
  gate: number = ecvGate(project),
): string | null {
  if (!isProductProject(project)) return AI_ADOPTION_NO_ECV;
  if (project.stage === 'post-launch') return 'Launched';
  if (gate < 2) return 'Too early at Gate 1';
  return project.financials.cashFlows.length === 0 ? 'Needs a cash flow' : null;
}

/** From here on a killed project stays killed. */
const RESTORE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** When the 30 days in which a killed project can be restored ended, once they have (ISO 8601). */
export function restoreClosedAt(killedAt: string | undefined, now: number): string | null {
  if (killedAt === undefined) return null;
  const closesAt = Date.parse(killedAt) + RESTORE_WINDOW_MS;
  return now > closesAt ? new Date(closesAt).toISOString() : null;
}

/** Why a project's status cannot become `next`; null when it can. */
export function statusRefusal({ status, stage, killedAt }: Pick<PrismProject, 'status' | 'stage' | 'killedAt'>, next: PrismProject['status'], now = Date.now()): string | null {
  if (next === status) return null;
  if (status === 'killed' && restoreClosedAt(killedAt, now)) return 'The project was killed more than 30 days ago and can no longer be restored.';
  if (next === 'completed' && !canComplete(stage)) return 'A project can be completed only in launch or post-launch.';
  return null;
}

export const canComplete = (stage: StageGateStage): boolean => stage === 'launch' || stage === 'post-launch';

/** Product projects: every track but AI adoption, whose projects the product charts leave out. */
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

/** Whether a killed project goes on outside the portfolio, licensed out or spun out: no kill rate counts it as a kill. */
export function wentElsewhere({ status, killReason }: Pick<PrismProject, 'status' | 'killReason'>): boolean {
  return status === 'killed' && (killReason === 'licensed-out' || killReason === 'spun-out');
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
 * - the reason of a Kill (`killReason`) goes with that status too;
 * - a stage change out of post-launch clears the post-launch review flags
 *   (`postLaunchReviewComplete`, `hitRateMet`);
 * - financials are re-derived for the resulting gate (`deriveFinancials`), so stored PV, ECV
 *   and PI always match their inputs; a Monte Carlo summary keeps the gate and the ECV it was run on, and
 *   counts only for them, so undoing a gate decision or an edit makes it current again;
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
  const { stageChangedAt, killedAt, killReason, completedAt, postLaunchReviewComplete, hitRateMet, ...rest } = edited;
  // A summary saved before it carried its gate and its ECV was run on the ones the project leaves.
  const { monteCarlo } = edited.financials;
  const financials =
    monteCarlo !== undefined && monteCarlo === before.financials.monteCarlo
      ? {
          ...edited.financials,
          monteCarlo: {
            ...(before.financials.ecv === null ? {} : { ecv: before.financials.ecv }),
            gateNumber: ecvGate(before),
            ...monteCarlo,
          },
        }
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
    ...(edited.status === 'killed' && killReason !== undefined ? { killReason } : {}),
    ...(nextCompletedAt === undefined ? {} : { completedAt: nextCompletedAt }),
    ...(leftPostLaunch || postLaunchReviewComplete === undefined ? {} : { postLaunchReviewComplete }),
    ...(leftPostLaunch || hitRateMet === undefined ? {} : { hitRateMet }),
    financials: deriveFinancials({ financials, gateNumber, stage: edited.stage, trackType: edited.trackType }),
    updatedAt: now,
  };
}
