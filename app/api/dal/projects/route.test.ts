import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequireAuth, mockRequirePermission, mockList, mockCreate } = vi.hoisted(() => ({
  mockRequireAuth: vi.fn(),
  mockRequirePermission: vi.fn(),
  mockList: vi.fn(),
  mockCreate: vi.fn(),
}));

vi.mock('@/app/api/dal/_helpers', () => ({
  requireAuth: mockRequireAuth,
  requirePermission: mockRequirePermission,
}));

vi.mock('@/db/client', () => ({
  getDb: vi.fn(() => ({})),
}));

vi.mock('@/composition/data/dal-server', () => ({
  createDrizzleDAL: vi.fn(() => ({
    projects: {
      list: mockList,
      create: mockCreate,
    },
  })),
}));

import { GET, POST } from './route';

describe('app/api/dal/projects route', () => {
  beforeEach(() => {
    mockRequireAuth.mockReset();
    mockRequirePermission.mockReset();
    mockList.mockReset();
    mockCreate.mockReset();
  });

  it('GET returns 401 when auth is missing', async () => {
    mockRequireAuth.mockResolvedValue(null);

    const response = await GET(new Request('http://localhost/api/dal/projects'));

    expect(response.status).toBe(401);
  });

  it('POST returns 403 when permission is denied', async () => {
    mockRequirePermission.mockResolvedValue({
      error: Response.json({ error: 'Forbidden' }, { status: 403 }),
    });

    const response = await POST(new Request('http://localhost/api/dal/projects', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    }));

    expect(response.status).toBe(403);
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
