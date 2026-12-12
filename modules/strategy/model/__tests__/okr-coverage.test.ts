import { describe, expect, it } from 'vitest';
import { calculateOkrCoverage, okrLabels, servesObjective } from '../okr-coverage';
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

  it('counts a project that serves an objective through a key result alone, and ignores ids that match nothing (S-07)', () => {
    const withResult = makeObjective('okr-r', 'Through a result', 0, {
      keyResults: [{ id: 'okr-r-kr-1', title: 'A result', unit: '', baseline: null, target: null, current: null, dueDate: null }],
    });
    const coverage = calculateOkrCoverage(
      [linked('p1', 1000, []), { ...linked('p2', 500, ['okr-gone']), keyResultIds: ['okr-r-kr-1', 'kr-gone'] }],
      [withResult],
    );
    expect(coverage).toEqual([{ objective: withResult, projectCount: 1, ecv: 500 }]);
  });
});

describe('servesObjective and okrLabels (S-07)', () => {
  const circular = makeObjective('okr-circular', 'Grow circular sales', 0, {
    keyResults: [
      { id: 'c1', title: 'Recycled-content sales', unit: '%', baseline: 8, target: 25, current: 14, dueDate: null },
      { id: 'c2', title: 'Certified grades', unit: 'grades', baseline: 0, target: 3, current: 1, dueDate: null },
    ],
  });
  const speed = makeObjective('okr-speed', 'Qualify faster', 1);

  it('serves an objective named in okrIds, or through one of its key results', () => {
    expect(servesObjective({ okrIds: ['okr-circular'] }, circular)).toBe(true);
    expect(servesObjective({ keyResultIds: ['c2'] }, circular)).toBe(true);
    expect(servesObjective({ okrIds: ['okr-speed'], keyResultIds: ['kr-gone'] }, circular)).toBe(false);
    expect(servesObjective({}, circular)).toBe(false);
  });

  it('labels each served objective in order, with the key results it serves in brackets', () => {
    expect(okrLabels({ okrIds: ['okr-speed', 'okr-circular'], keyResultIds: ['c2', 'c1'] }, [circular, speed])).toEqual([
      'Grow circular sales (Recycled-content sales, Certified grades)',
      'Qualify faster',
    ]);
    expect(okrLabels({}, [circular, speed])).toEqual([]);
  });
});
