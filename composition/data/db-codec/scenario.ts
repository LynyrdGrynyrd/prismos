import type { scenarios } from '@/db/schema';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import { ScenarioSchema } from '@/modules/scenarios/model/scenario';
import { type EntityCodec, nowIso } from './codec';

export const scenarioCodec: EntityCodec<Scenario, typeof scenarios> = {
  entity: 'scenarios',
  schema: ScenarioSchema,
  fields: {
    id: { column: 'id', encoding: 'value' },
    name: { column: 'name', encoding: 'value' },
    resourceUnit: { column: 'resourceUnit', encoding: 'value' },
    resourceConstraint: { column: 'resourceConstraint', encoding: 'value' },
    createdAt: { column: 'createdAt', encoding: 'epochMs', ifNull: nowIso },
    updatedAt: { column: 'updatedAt', encoding: 'epochMs', ifNull: nowIso },
  },
  noColumn: {
    // Rows of scenarioProjects; the DAL supplies them.
    includedProjectIds: null,
  },
};
