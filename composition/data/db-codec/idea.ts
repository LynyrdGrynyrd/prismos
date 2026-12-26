import type { ideas } from '@/db/schema';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import { type EntityCodec, nowIso } from './codec';

export const ideaCodec: EntityCodec<IdeaModel, typeof ideas> = {
  entity: 'ideas',
  schema: IdeaModelSchema,
  fields: {
    id: { column: 'id', encoding: 'value' },
    title: { column: 'title', encoding: 'value' },
    description: { column: 'description', encoding: 'value', ifNull: () => '' },
    status: { column: 'status', encoding: 'value', ifNull: () => 'submitted' },
    submittedBy: { column: 'submittedBy', encoding: 'value', ifNull: () => '' },
    agent: { column: 'agent', encoding: 'value' },
    submittedAt: { column: 'submittedAt', encoding: 'epochMs', ifNull: nowIso },
    promotedToProjectId: { column: 'promotedToProjectId', encoding: 'value' },
    tags: { column: 'tags', encoding: 'json' },
    score: { column: 'score', encoding: 'value' },
    declineReason: { column: 'declineReason', encoding: 'value' },
    prismEvaluationId: { column: 'prismEvaluationId', encoding: 'value' },
    reviewNotes: { column: 'reviewNotes', encoding: 'value' },
    reviewedAt: { column: 'reviewedAt', encoding: 'value' },
    reviewedBy: { column: 'reviewedBy', encoding: 'value' },
    createdAt: { column: 'createdAt', encoding: 'epochMs', ifNull: nowIso },
    updatedAt: { column: 'updatedAt', encoding: 'epochMs', ifNull: nowIso },
  },
  noColumn: {},
};
