import { describe, expect, it } from 'vitest';
import { ScenarioSchema } from '../scenario';

describe('ScenarioSchema', () => {
  // Nothing ever wrote a scenario's own resource limit or unit; a record that still has them loads without them.
  it('drops the resource limit and unit an older record may carry', () => {
    const scenario = ScenarioSchema.parse({
      id: 's1',
      name: 'Older',
      includedProjectIds: ['p1'],
      resourceConstraint: 1_000_000,
      resourceUnit: 'dollars',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(scenario).not.toHaveProperty('resourceConstraint');
    expect(scenario).not.toHaveProperty('resourceUnit');
    expect(scenario.includedProjectIds).toEqual(['p1']);
  });
});
