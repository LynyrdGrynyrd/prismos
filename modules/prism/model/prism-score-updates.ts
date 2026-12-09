import type { PrismEvaluationModel } from '@/types/prism-evaluation';

export interface PrismRaterScoreUpdate {
  criterionId: string;
  subFactorId: string;
  score: number;
}

export function applyPrismRaterScoreUpdates(
  evaluation: PrismEvaluationModel,
  raterId: string,
  updates: PrismRaterScoreUpdate[],
) {
  let raterScoreRecord = evaluation.raterScores.find((record) => record.raterId === raterId);
  if (!raterScoreRecord) {
    raterScoreRecord = { raterId, criterionScores: [] };
    evaluation.raterScores.push(raterScoreRecord);
  }

  for (const { criterionId, subFactorId, score } of updates) {
    let criterionScoreRecord = raterScoreRecord.criterionScores.find(
      (record) => record.criterionId === criterionId,
    );
    if (!criterionScoreRecord) {
      criterionScoreRecord = { criterionId, subFactorScores: [] };
      raterScoreRecord.criterionScores.push(criterionScoreRecord);
    }

    const subFactorRecord = criterionScoreRecord.subFactorScores.find(
      (record) => record.subFactorId === subFactorId,
    );
    if (subFactorRecord) {
      subFactorRecord.score = score;
    } else {
      criterionScoreRecord.subFactorScores.push({ subFactorId, score });
    }
  }
}
