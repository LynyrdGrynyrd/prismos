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
    submittedAt: { column: 'submittedAt', encoding: 'epochMs', ifNull: nowIso },
    promotedToProjectId: { column: 'promotedToProjectId', encoding: 'value' },
    tags: { column: 'tags', encoding: 'json' },
  },
  // X-04 adds these columns.
  noColumn: {
    score: null,
    declineReason: null,
    prismEvaluationId: null,
    reviewNotes: null,
    reviewedAt: null,
    reviewedBy: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
};
