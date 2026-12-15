import { PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { AI_ADOPTION_NO_ECV, currentEvaluation, deriveFinancials, isPrismComplete, isProductProject } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';

/**
 * The project's numbers at the gate under review: ECV and PI by that gate's formula, and for a
 * product the PRISM Ps and score. The gate one-pager prints them; the gate review form shows them
 * before the decision. Display only: nothing here is stored.
 */
export function gateNumbers(project: PrismProject, gate: number): { term: string; value: string }[] {
  const product = isProductProject(project);
  // PRISM scores a product; SPARK scores an AI-adoption project in its place (S-11), so it has no evaluation.
  const prism = currentEvaluation(project)?.calculations;
  const complete = prism && isPrismComplete(prism) ? prism : null;
  const partial = prism && !complete ? `${prism.scoredCriteria} of 7 criteria scored` : null;
  const { ecv, productivityIndex } = deriveFinancials(project, gate);
  // Without an ECV, a product is at Gate 1, too early for one; an AI-adoption project has none at any gate.
  const noEcv = product ? 'Not computed at Gate 1' : AI_ADOPTION_NO_ECV;
  const noPi = product ? 'Not computed' : NO_VALUE;
  return [
    { term: `ECV (Gate ${gate})`, value: ecv !== null ? formatCurrencyShort(ecv) : noEcv },
    { term: `PI (Gate ${gate})`, value: productivityIndex !== undefined ? productivityIndex.toFixed(2) : noPi },
    ...(product
      ? [
          { term: PS_PRISM_LABEL, value: complete ? formatPs(complete.ps) : partial ? NO_VALUE : 'Not scored' },
          { term: 'PRISM score', value: complete ? `${complete.totalScore.toFixed(1)} of 100` : (partial ?? 'Not scored') },
        ]
      : []),
  ];
}
