import type { Objective } from '@/modules/strategy/model';

/** An objective with no key results, sorted where it is listed; override any field. */
export function makeObjective(id: string, title: string, sortOrder = 0, overrides: Partial<Objective> = {}): Objective {
  return {
    id,
    portfolioId: 'portfolio-1',
    title,
    owner: '',
    period: '',
    sortOrder,
    keyResults: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}
