import { chanceOfSuccess } from '@/modules/financials/model';
import { currentEvaluation, isPrismComplete } from './prism-evaluation';
import type { PrismProject } from './prism-project';
import { ecvGate, noEcvReason } from './project-lifecycle';

/** Ps from this whole percent up is likely. A PrismOS convention: Cooper prints no line. */
export const LIKELY_PS = 50;

/**
 * The chance the project's own stages give (Pc × Pt, what its ECV weighs the payoff by), in whole
 * percent, when it and the PRISM estimate disagree on whether success is likely; null when they agree
 * or either is missing. They are separate estimates of one thing, so a screen that shows the PRISM one
 * alone would call a project a Pearl that its own ECV expects to fail.
 */
export function stageChanceAgainstPrism(
  project: Pick<PrismProject, 'financials' | 'gateNumber' | 'stage' | 'trackType' | 'processVariant' | 'prismEvaluations'>,
): number | null {
  const prism = currentEvaluation(project)?.calculations;
  if (!prism || !isPrismComplete(prism) || noEcvReason(project) !== null) return null;
  const own = Math.round(chanceOfSuccess(project.financials, ecvGate(project)) * 100);
  return own >= LIKELY_PS === Math.round(prism.ps) >= LIKELY_PS ? null : own;
}
