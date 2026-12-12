import type { keyResults, objectives } from '@/db/schema';
import type { KeyResult, Objective } from '@/modules/strategy/model';
import { KeyResultSchema, ObjectiveSchema } from '@/modules/strategy/model';
import { type EntityCodec, nowIso } from './codec';

export const objectiveCodec: EntityCodec<Objective, typeof objectives> = {
  entity: 'objectives',
  schema: ObjectiveSchema,
  fields: {
    id: { column: 'id', encoding: 'value' },
    portfolioId: { column: 'portfolioId', encoding: 'value' },
    title: { column: 'title', encoding: 'value' },
    owner: { column: 'owner', encoding: 'value' },
    period: { column: 'period', encoding: 'value' },
    sortOrder: { column: 'sortOrder', encoding: 'value' },
    createdAt: { column: 'createdAt', encoding: 'epochMs', ifNull: nowIso },
    updatedAt: { column: 'updatedAt', encoding: 'epochMs', ifNull: nowIso },
  },
  noColumn: {
    // Rows of keyResults; the DAL supplies them.
    keyResults: null,
  },
};

/** A key result's own fields; the DAL writes its objectiveId and sortOrder beside them. */
export const keyResultCodec: EntityCodec<KeyResult, typeof keyResults> = {
  entity: 'keyResults',
  schema: KeyResultSchema,
  fields: {
    id: { column: 'id', encoding: 'value' },
    title: { column: 'title', encoding: 'value' },
    unit: { column: 'unit', encoding: 'value' },
    baseline: { column: 'baseline', encoding: 'value', ifNull: () => null },
    target: { column: 'target', encoding: 'value', ifNull: () => null },
    current: { column: 'current', encoding: 'value', ifNull: () => null },
    dueDate: { column: 'dueDate', encoding: 'value', ifNull: () => null },
  },
  noColumn: {},
};
