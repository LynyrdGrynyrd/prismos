import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { BASE_VERSION_HEADER } from '@/composition/data/api/base-version';
import type { PrismProject, PrismEvaluationModel } from '@/modules/projects/model';
import type { UserRole } from '@/platform/auth/permissions';

const { mockUser, mockGet, mockUpdate } = vi.hoisted(() => ({
  mockUser: vi.fn(),
  mockGet: vi.fn(),
  mockUpdate: vi.fn(),
}));

vi.mock('@/platform/auth/auth-session', () => ({
  getAuthenticatedUser: mockUser,
}));

vi.mock('@/db/client', () => ({
  getDb: vi.fn(() => ({})),
}));

vi.mock('@/composition/data/dal-server', () => ({
  createDrizzleDAL: vi.fn(() => ({ projects: { get: mockGet, update: mockUpdate } })),
}));

import { PATCH } from './route';

const STORED = makeProject({ id: 'p1', updatedAt: '2026-12-01T00:00:00.000Z' });
const EVALUATION: PrismEvaluationModel = {
  id: 'eval-1',
  projectId: 'p1',
  name: 'Initial Evaluation',
  mode: 'individual',
  raters: [{ id: 'r1', name: 'Primary Rater', type: 'human' }],
  raterScores: [],
  calculations: { mainScores: {}, scoredCriteria: 0, totalScore: null, ps: null, psModel: 'lookup' },
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

function patch(record: PrismProject, headers: Record<string, string> = {}): Promise<Response> {
  return PATCH(
    new Request('http://localhost/api/dal/projects/p1', {
      method: 'PATCH',
      body: JSON.stringify(record),
      headers: { 'Content-Type': 'application/json', ...headers },
    }),
    { params: Promise.resolve({ id: 'p1' }) },
  );
}

function signIn(role: UserRole): void {
  mockUser.mockResolvedValue({ id: 'u1', email: 'u@example.test', name: 'U', role });
}

describe('PATCH /api/dal/projects/[id]', () => {
  beforeEach(() => {
    mockUser.mockReset();
    mockGet.mockReset().mockResolvedValue(STORED);
    mockUpdate.mockReset().mockResolvedValue(undefined);
  });

  // D-01: PRISM scores live on the project, and the route took edit:projects, which evaluators lack.
  it('lets an evaluator save a change to the PRISM evaluations', async () => {
    signIn('evaluator');
    const scored = { ...STORED, prismEvaluations: [EVALUATION], updatedAt: '2026-12-14T10:00:00.000Z' };

    const response = await patch(scored);

    expect(response.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith('p1', scored);
  });

  it('refuses an evaluator any other change', async () => {
    signIn('evaluator');

    const response = await patch({ ...STORED, name: 'Renamed', prismEvaluations: [EVALUATION] });

    expect(response.status).toBe(403);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('refuses a viewer even a PRISM change', async () => {
    signIn('viewer');

    const response = await patch({ ...STORED, prismEvaluations: [EVALUATION] });

    expect(response.status).toBe(403);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('lets a director change anything', async () => {
    signIn('director');

    const response = await patch({ ...STORED, name: 'Renamed' });

    expect(response.status).toBe(200);
  });

  // D-05: the second of two saves made from the same copy overwrote the first.
  it('answers 409 with the stored record when it changed since the copy the save was made from', async () => {
    signIn('director');

    const response = await patch({ ...STORED, name: 'Renamed' }, { [BASE_VERSION_HEADER]: '2026-11-30T00:00:00.000Z' });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ current: STORED });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('saves when the copy it was made from is the stored one', async () => {
    signIn('director');

    const response = await patch({ ...STORED, name: 'Renamed' }, { [BASE_VERSION_HEADER]: STORED.updatedAt });

    expect(response.status).toBe(200);
  });
});
