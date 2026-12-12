import { describe, expect, it } from 'vitest';
import { calculateOkrCoverage } from '../okr-coverage';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import { makeObjective } from '@/composition/testing/fixtures/objectives';
import type { PrismProject } from '@/modules/projects/model';

describe('calculateOkrCoverage', () => {
  const objectives = [makeObjective('okr-a', 'Grow circular sales', 0), makeObjective('okr-b', 'Qualify faster', 1)];
  const linked = (id: string, ecv: number | null, okrIds: string[], status: PrismProject['status'] = 'active') => {
    const project = makeProject({ gate: 3 });
    return { ...project, id, status, okrIds, financials: { ...project.financials, ecv } };
  };

  it('counts the active projects behind each OKR and sums their ECV, in the order given', () => {
    const coverage = calculateOkrCoverage(
      [
        linked('p1', 3000, ['okr-a']),
        linked('p2', null, ['okr-a', 'okr-gone']),
        linked('p3', 9000, ['okr-b'], 'completed'),
      ],
      objectives,
    );
    expect(coverage).toEqual([
      { objective: objectives[0], projectCount: 2, ecv: 3000 },
      { objective: objectives[1], projectCount: 0, ecv: 0 },
    ]);
  });
});
