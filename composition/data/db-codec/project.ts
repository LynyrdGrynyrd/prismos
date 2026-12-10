import type { projects } from '@/db/schema';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { PrismProjectSchema } from '@/modules/projects/model/prism-project';
import { type EntityCodec, nowIso } from './codec';

export const projectCodec: EntityCodec<PrismProject, typeof projects> = {
  entity: 'projects',
  schema: PrismProjectSchema,
  fields: {
    id: { column: 'id', encoding: 'value' },
    portfolioId: { column: 'portfolioId', encoding: 'value', ifNull: () => '' },
    name: { column: 'name', encoding: 'value' },
    description: { column: 'description', encoding: 'value', ifNull: () => '' },
    status: { column: 'status', encoding: 'value' },
    stage: { column: 'stage', encoding: 'value' },
    processVariant: { column: 'processVariant', encoding: 'value', ifNull: () => 'full' },
    trackType: { column: 'trackType', encoding: 'value', ifNull: () => 'commercial' },
    trl: { column: 'trl', encoding: 'value', ifNull: () => 1 },
    innovationType: { column: 'innovationType', encoding: 'value', ifNull: () => 'incremental' },
    gateNumber: { column: 'gateNumber', encoding: 'value', ifNull: () => 1 },
    financials: { column: 'financials', encoding: 'json', ifNull: () => ({}) },
    prismEvaluations: { column: 'prismEvaluations', encoding: 'json', ifNull: () => [] },
    canvas: { column: 'canvas', encoding: 'json' },
    teamMembers: { column: 'team', encoding: 'json', ifNull: () => [] },
    tags: { column: 'tags', encoding: 'json', ifNull: () => [] },
    createdAt: { column: 'createdAt', encoding: 'epochMs', ifNull: nowIso },
    updatedAt: { column: 'updatedAt', encoding: 'epochMs', ifNull: nowIso },
  },
  // X-04 adds these columns.
  noColumn: {
    sponsor: () => '',
    lead: () => '',
    stakeholders: () => [],
    vocEvidenceNotes: null,
    technologyNewness: null,
    marketNewness: null,
    killedAt: null,
    completedAt: null,
    stageChangedAt: null,
    nextGateDate: null,
    targetLaunchDate: null,
    actualLaunchDate: null,
    projectedGateDates: null,
    hitRateMet: null,
    postLaunchReviewComplete: null,
    charter: null,
    customerQualifications: null,
    mrl: null,
    scaleUpStage: null,
    endMarkets: null,
    sustainability: null,
    okrIds: null,
  },
};
