import { closingGate, stagesFor } from './stage-gate-map';
import { isActiveProject, isProductProject } from './project-lifecycle';
import type { PrismProject, StageGateStage } from './prism-project';

/** The one thing to do next on a project; the screen words it and links to where it is done. */
export type NextStep =
  | { kind: 'cash-flow' }
  | { kind: 'score' }
  | { kind: 'decision'; gate: number }
  | { kind: 'move'; stage: StageGateStage }
  | { kind: 'post-launch-review' }
  | { kind: 'complete' };

/**
 * What a project needs next, from what is missing: a cash flow, where the next gate has an ECV; its
 * scorecard; the decision of the gate that closes its stage; the move to the next stage where no gate
 * stands between; after launch, the post-launch review. Null for a killed or completed project.
 *
 * `scored`: its scorecard is complete (PRISM, or SPARK for an AI-adoption project).
 * `finalReviewDone`: its Final post-launch review is recorded.
 */
export function nextStep(
  project: Pick<PrismProject, 'financials' | 'gateNumber' | 'processVariant' | 'stage' | 'status' | 'trackType'>,
  { scored, finalReviewDone }: { scored: boolean; finalReviewDone: boolean },
): NextStep | null {
  if (!isActiveProject(project)) return null;
  if (project.stage === 'post-launch') return finalReviewDone ? { kind: 'complete' } : { kind: 'post-launch-review' };
  const gate = closingGate(project.processVariant, project.stage);
  const hasEcv = isProductProject(project) && Math.max(project.gateNumber, gate ?? 0) >= 2;
  if (hasEcv && project.financials.cashFlows.length === 0) return { kind: 'cash-flow' };
  if (!scored) return { kind: 'score' };
  if (gate !== null) return { kind: 'decision', gate };
  const stages = stagesFor(project.processVariant);
  const next = stages[stages.indexOf(project.stage) + 1];
  return next === undefined ? null : { kind: 'move', stage: next };
}
