import { describe, expect, it } from 'vitest';
import type { PrismEvaluationModel } from '@/modules/projects/model';
import { applyPrismRaterScoreUpdates } from '../prism-score-updates';

const evaluation = (): PrismEvaluationModel => ({
  id: 'e', projectId: 'p', name: 'E', mode: 'individual',
  raters: [{ id: 'r', name: 'R', type: 'human' }],
  raterScores: [{ raterId: 'r', criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 6 }, { subFactorId: 'PA2', score: 4 }] }] }],
  calculations: { mainScores: {}, scoredCriteria: 0, totalScore: null, ps: null, psModel: 'lookup' },
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
});

// Undo of a first score (UX review 2026-12-15) puts the sub-factor back to unscored.
describe('applyPrismRaterScoreUpdates with a null score', () => {
  it('removes that sub-factor score and keeps the rest', () => {
    const e = evaluation();
    applyPrismRaterScoreUpdates(e, 'r', [{ criterionId: 'PA', subFactorId: 'PA1', score: null }]);
    expect(e.raterScores[0]!.criterionScores).toEqual([{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA2', score: 4 }] }]);
  });

  it('drops a criterion left with no scores, so it counts as unscored again', () => {
    const e = evaluation();
    applyPrismRaterScoreUpdates(e, 'r', [
      { criterionId: 'PA', subFactorId: 'PA1', score: null },
      { criterionId: 'PA', subFactorId: 'PA2', score: null },
    ]);
    expect(e.raterScores[0]!.criterionScores).toEqual([]);
  });

  it('does nothing for a sub-factor that was never scored', () => {
    const e = evaluation();
    applyPrismRaterScoreUpdates(e, 'r', [{ criterionId: 'MA', subFactorId: 'MA1', score: null }]);
    expect(e.raterScores[0]!.criterionScores).toHaveLength(1);
    expect(e.raterScores[0]!.criterionScores[0]!.subFactorScores).toHaveLength(2);
  });
});
