import type { scorecardRaters, scorecards } from '@/db/schema';
import type { ScorecardRater, ScorecardRecord } from '@/modules/strategy/model';
import { ScorecardRaterSchema, ScorecardRecordSchema } from '@/modules/strategy/model';
import { type EntityCodec, nowIso } from './codec';

export const scorecardCodec: EntityCodec<ScorecardRecord, typeof scorecards> = {
  entity: 'scorecards',
  schema: ScorecardRecordSchema,
  fields: {
    id: { column: 'id', encoding: 'value' },
    projectId: { column: 'projectId', encoding: 'value' },
    kind: { column: 'kind', encoding: 'value' },
    gateNumber: { column: 'gateNumber', encoding: 'value' },
    createdAt: { column: 'createdAt', encoding: 'epochMs', ifNull: nowIso },
    updatedAt: { column: 'updatedAt', encoding: 'epochMs', ifNull: nowIso },
  },
  noColumn: {
    // Rows of scorecardRaters; the DAL supplies them.
    raters: null,
  },
};

/** A rater's own fields; the DAL writes its scorecardId and sortOrder beside them. */
export const scorecardRaterCodec: EntityCodec<ScorecardRater, typeof scorecardRaters> = {
  entity: 'scorecardRaters',
  schema: ScorecardRaterSchema,
  fields: {
    id: { column: 'id', encoding: 'value' },
    name: { column: 'name', encoding: 'value' },
    role: { column: 'role', encoding: 'value' },
    userId: { column: 'userId', encoding: 'value' },
    scoredAt: { column: 'scoredAt', encoding: 'value' },
  },
  noColumn: {
    // Rows of scorecardScores; the DAL supplies them.
    scores: null,
  },
};
