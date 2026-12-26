import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { assumptionsDue, settledAssumptions, untestedAssumptions, withAnswer, withoutAnswer, type ProjectAssumption } from '../assumptions';
import { PrismProjectSchema } from '../prism-project';

const assumption = (id: string, gate: number, change: Partial<ProjectAssumption> = {}): ProjectAssumption => ({
  id, text: `Assumption ${id}`, gate, createdAt: '2026-12-01T00:00:00.000Z', ...change,
});
const HELD = { held: true, at: '2026-12-10T00:00:00.000Z' };

describe('assumptions', () => {
  const list = [
    assumption('gate-4', 4),
    assumption('gate-3-newer', 3, { createdAt: '2026-12-02T00:00:00.000Z' }),
    assumption('settled', 3, { result: HELD }),
    assumption('gate-3', 3),
    assumption('gate-2', 2),
  ];
  const ids = (assumptions: ProjectAssumption[]) => assumptions.map(({ id }) => id);

  it('are due by a gate when they are untested and its gate is that one or an earlier one', () => {
    expect(ids(assumptionsDue({ assumptions: list }, 3))).toEqual(['gate-2', 'gate-3', 'gate-3-newer']);
    expect(assumptionsDue({}, 3)).toEqual([]);
  });

  it('come by gate, then by age, with the settled ones apart', () => {
    expect(ids(untestedAssumptions(list))).toEqual(['gate-2', 'gate-3', 'gate-3-newer', 'gate-4']);
    expect(ids(settledAssumptions(list))).toEqual(['settled']);
  });

  it('keep the date of an answer whose note changes, and take a new one with a new answer', () => {
    const settled = assumption('a', 3, { result: HELD });
    const later = '2026-12-20T00:00:00.000Z';
    expect(withAnswer(settled, { held: true, note: '4 of 5 agreed' }, later).result).toEqual({ held: true, note: '4 of 5 agreed', at: HELD.at });
    expect(withAnswer(settled, { held: false }, later).result).toEqual({ held: false, at: later });
    expect(withoutAnswer(settled)).toEqual(assumption('a', 3));
  });

  it('read back from storage, and a project saved before them has none', () => {
    expect(PrismProjectSchema.parse(makeProject())).not.toHaveProperty('assumptions');
    expect(PrismProjectSchema.parse(makeProject({ assumptions: list })).assumptions).toEqual(list);
    expect(PrismProjectSchema.safeParse(makeProject({ assumptions: [assumption('a', 6)] })).success).toBe(false);
  });
});
