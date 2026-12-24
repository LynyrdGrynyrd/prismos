import type { gateReviews } from '@/db/schema';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import { GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import { type EntityCodec, nowIso } from './codec';

export const gateReviewCodec: EntityCodec<GateReviewRecord, typeof gateReviews> = {
  entity: 'gateReviews',
  schema: GateReviewRecordSchema,
  fields: {
    id: { column: 'id', encoding: 'value' },
    projectId: { column: 'projectId', encoding: 'value' },
    gateNumber: { column: 'gateNumber', encoding: 'value' },
    reviewDate: { column: 'reviewDate', encoding: 'value', ifNull: nowIso },
    attendees: { column: 'attendees', encoding: 'json', ifNull: () => [] },
    deliverables: { column: 'deliverables', encoding: 'json', ifNull: () => [] },
    decision: { column: 'decision', encoding: 'value', ifNull: () => 'hold' },
    rationale: { column: 'rationale', encoding: 'value', ifNull: () => '' },
    minutesSummary: { column: 'minutesSummary', encoding: 'value' },
    mustMeet: { column: 'mustMeet', encoding: 'json', ifNull: () => [] },
    shouldMeet: { column: 'shouldMeet', encoding: 'json', ifNull: () => [] },
    resourcesCommitted: { column: 'resourcesCommitted', encoding: 'value' },
    committedFtes: { column: 'committedFtes', encoding: 'value' },
    committedBudget: { column: 'committedBudget', encoding: 'value' },
    decidedBy: { column: 'decidedBy', encoding: 'value' },
    recordedBy: { column: 'recordedBy', encoding: 'value' },
    prismEvaluationId: { column: 'prismEvaluationId', encoding: 'value' },
    before: { column: 'beforeState', encoding: 'json' },
    after: { column: 'afterState', encoding: 'json' },
    nextGateDate: { column: 'nextGateDate', encoding: 'value' },
    conditions: { column: 'conditions', encoding: 'json' },
    supplyCheck: { column: 'supplyCheck', encoding: 'json' },
    ecoCheck: { column: 'ecoCheck', encoding: 'json' },
    snapshot: { column: 'snapshot', encoding: 'json' },
    createdAt: { column: 'createdAt', encoding: 'epochMs', ifNull: nowIso },
    updatedAt: { column: 'updatedAt', encoding: 'epochMs', ifNull: nowIso },
  },
  noColumn: {},
};
