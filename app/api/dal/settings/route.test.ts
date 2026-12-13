import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequirePermission, mockGet, mockSet } = vi.hoisted(() => ({
  mockRequirePermission: vi.fn(),
  mockGet: vi.fn(),
  mockSet: vi.fn(),
}));

vi.mock('@/app/api/dal/_helpers', () => ({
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
    mockRequirePermission.mockReset();
    mockGet.mockReset();
    mockSet.mockReset();
  });

  it('GET rejects non-allowlisted keys', async () => {
    mockRequirePermission.mockResolvedValue({ user: { userId: 'u1', role: 'director' }, error: null });

    const response = await GET(new Request('http://localhost/api/dal/settings?key=unknown'));

    expect(response.status).toBe(403);
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('PUT allows migration flag updates for authenticated users without manage:settings', async () => {
    // Signed in (every role has view:all); manage:settings is never asked for.
    mockRequirePermission.mockImplementation(async (_req: Request, permission: string) =>
      permission === 'view:all' ? { user: { userId: 'u1', role: 'viewer' }, error: null } : { user: null, error: Response.json({ error: 'Forbidden' }, { status: 403 }) },
    );

    const response = await PUT(new Request('http://localhost/api/dal/settings', {
      method: 'PUT',
      body: JSON.stringify({ key: 'prismos-migration-done', value: true }),
      headers: { 'Content-Type': 'application/json' },
    }));

    expect(response.status).toBe(200);
    expect(mockSet).toHaveBeenCalledWith('prismos-migration-done', true);
    expect(mockRequirePermission).not.toHaveBeenCalledWith(expect.anything(), 'manage:settings');
  });
});
