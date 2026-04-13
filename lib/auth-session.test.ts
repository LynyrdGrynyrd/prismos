import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGetSession } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  auth: {
    api: {
      getSession: mockGetSession,
    },
  },
}));

import { getAuthenticatedUser } from './auth-session';

describe('getAuthenticatedUser', () => {
  beforeEach(() => {
    mockGetSession.mockReset();
  });

  it('returns null when there is no verified session', async () => {
    mockGetSession.mockResolvedValue(null);

    await expect(getAuthenticatedUser(new Headers())).resolves.toBeNull();
  });

  it('normalizes unexpected roles to viewer', async () => {
    mockGetSession.mockResolvedValue({
      user: {
        id: 'user-1',
        role: 'admin',
      },
    });

    await expect(getAuthenticatedUser(new Headers())).resolves.toEqual({
      userId: 'user-1',
      role: 'viewer',
    });
  });

  it('returns the verified user and supported role', async () => {
    mockGetSession.mockResolvedValue({
      user: {
        id: 'user-2',
        role: 'director',
      },
    });

    await expect(getAuthenticatedUser(new Headers())).resolves.toEqual({
      userId: 'user-2',
      role: 'director',
    });
  });
});
