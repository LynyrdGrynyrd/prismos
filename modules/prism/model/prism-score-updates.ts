import type { PrismEvaluationModel } from '@/modules/projects/model';

export interface PrismRaterScoreUpdate {
  criterionId: string;
  subFactorId: string;
  /** 0-10, or null to remove the score, as undoing a first score does. */
  score: number | null;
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
    if (score === null) {
      removeSubFactorScore(raterScoreRecord, criterionId, subFactorId);
      continue;
    }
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

/** Remove one sub-factor score, and the criterion's record once it holds none, so the criterion reads as unscored. */
function removeSubFactorScore(
  raterScoreRecord: PrismEvaluationModel['raterScores'][number],
  criterionId: string,
  subFactorId: string,
) {
  const criterionScoreRecord = raterScoreRecord.criterionScores.find((record) => record.criterionId === criterionId);
  if (!criterionScoreRecord) return;
  criterionScoreRecord.subFactorScores = criterionScoreRecord.subFactorScores.filter((record) => record.subFactorId !== subFactorId);
  if (criterionScoreRecord.subFactorScores.length === 0) {
    raterScoreRecord.criterionScores = raterScoreRecord.criterionScores.filter((record) => record !== criterionScoreRecord);
  }
}
