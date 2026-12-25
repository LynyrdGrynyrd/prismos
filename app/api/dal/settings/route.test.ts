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

  it('PUT takes the settings permission, so a viewer changes no shared setting', async () => {
    mockRequirePermission.mockImplementation(async (_req: Request, permission: string) =>
      permission === 'manage:settings'
        ? { user: null, error: Response.json({ error: 'Forbidden' }, { status: 403 }) }
        : { user: { userId: 'u1', name: 'Vic Viewer', role: 'viewer' }, error: null },
    );

    const response = await PUT(new Request('http://localhost/api/dal/settings', {
      method: 'PUT',
      body: JSON.stringify({ key: 'prismos-migration-done', value: false }),
      headers: { 'Content-Type': 'application/json' },
    }));

    expect(response.status).toBe(403);
    expect(mockSet).not.toHaveBeenCalled();
  });
});
