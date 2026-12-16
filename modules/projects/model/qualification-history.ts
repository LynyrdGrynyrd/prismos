import { QualificationStageSchema, type CustomerQualification, type QualificationStage } from './prism-project';

const STAGES = QualificationStageSchema.options;

export type QualificationStepStatus = 'reached' | 'skipped' | 'not-reached';

/**
 * Whether the customer reached a stage, passed over it in a jump, or has not got there.
 * A stage reached once stays reached. A record without history counts every stage up to
 * its current one as reached.
 */
export function qualificationStepStatus(q: CustomerQualification, stage: QualificationStage): QualificationStepStatus {
  if (q.stageHistory === undefined) {
    return STAGES.indexOf(stage) <= STAGES.indexOf(q.stage) ? 'reached' : 'not-reached';
  }
  const steps = q.stageHistory.filter((step) => step.stage === stage);
  if (steps.some((step) => !step.skipped)) return 'reached';
  return steps.length > 0 ? 'skipped' : 'not-reached';
}

/**
 * A customer entering qualification: at sample request, reached `now`, with no trials.
 * The caller gives it an id.
 */
export function newQualification(customer: string, now: string): Omit<CustomerQualification, 'id'> {
  return {
    customer,
    stage: 'sample-request',
    trials: [],
    stageHistory: [{ stage: 'sample-request', at: now, skipped: false }],
  };
}

/** The stages a move forward to `target` passes over without the customer having reached them. */
export function stagesSkippedBy(q: CustomerQualification, target: QualificationStage): QualificationStage[] {
  return STAGES.slice(STAGES.indexOf(q.stage) + 1, STAGES.indexOf(target)).filter(
    (stage) => qualificationStepStatus(q, stage) !== 'reached',
  );
}

/**
 * Moves the customer to `target` and records it, with the stages passed over as skipped.
 * Moving back keeps the history. A record without history first gets its stages up to the
 * current one as reached, with no time.
 */
export function moveQualificationStage(q: CustomerQualification, target: QualificationStage, at: string): CustomerQualification {
  if (target === q.stage) return q;
  const history = q.stageHistory ?? STAGES.slice(0, STAGES.indexOf(q.stage) + 1).map((stage) => ({ stage, skipped: false }));
  return {
    ...q,
    stage: target,
    stageHistory: [
      ...history,
      ...stagesSkippedBy(q, target).map((stage) => ({ stage, at, skipped: true })),
      { stage: target, at, skipped: false },
    ],
  };
}
