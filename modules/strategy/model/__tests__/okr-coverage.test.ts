import { describe, expect, it } from 'vitest';
import { calculateOkrCoverage } from '../okr-coverage';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';

describe('calculateOkrCoverage', () => {
  const okrs = [
    { id: 'okr-a', objective: 'Grow circular sales', keyResults: [] },
    { id: 'okr-b', objective: 'Qualify faster', keyResults: [] },
  ];
  const linked = (id: string, ecv: number | null, okrIds: string[], status: PrismProject['status'] = 'active') => {
    const project = makeProject({ gate: 3 });
    return { ...project, id, status, okrIds, financials: { ...project.financials, ecv } };
  };

  it('counts the active projects behind each OKR and sums their ECV, in settings order', () => {
    const coverage = calculateOkrCoverage(
      [
        linked('p1', 3000, ['okr-a']),
        linked('p2', null, ['okr-a', 'okr-gone']),
        linked('p3', 9000, ['okr-b'], 'completed'),
      ],
      okrs,
    );
    expect(coverage).toEqual([
      { okr: okrs[0], projectCount: 2, ecv: 3000 },
      { okr: okrs[1], projectCount: 0, ecv: 0 },
    ]);
  });
});
