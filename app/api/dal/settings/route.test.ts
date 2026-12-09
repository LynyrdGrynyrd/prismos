import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequireAuth, mockRequirePermission, mockGet, mockSet } = vi.hoisted(() => ({
  mockRequireAuth: vi.fn(),
  mockRequirePermission: vi.fn(),
  mockGet: vi.fn(),
  mockSet: vi.fn(),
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
    settings: {
      get: mockGet,
      set: mockSet,
    },
  })),
}));

import { GET, PUT } from './route';

describe('app/api/dal/settings route', () => {
  beforeEach(() => {
    mockRequireAuth.mockReset();
    mockRequirePermission.mockReset();
    mockGet.mockReset();
    mockSet.mockReset();
  });

  it('GET rejects non-allowlisted keys', async () => {
    mockRequireAuth.mockResolvedValue({ userId: 'u1', role: 'director' });

    const response = await GET(new Request('http://localhost/api/dal/settings?key=unknown'));

    expect(response.status).toBe(403);
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('PUT allows migration flag updates for authenticated users without manage:settings', async () => {
    mockRequireAuth.mockResolvedValue({ userId: 'u1', role: 'viewer' });

    const response = await PUT(new Request('http://localhost/api/dal/settings', {
      method: 'PUT',
      body: JSON.stringify({ key: 'prismos-migration-done', value: true }),
      headers: { 'Content-Type': 'application/json' },
    }));

    expect(response.status).toBe(200);
    expect(mockSet).toHaveBeenCalledWith('prismos-migration-done', true);
    expect(mockRequirePermission).not.toHaveBeenCalled();
  });
});
