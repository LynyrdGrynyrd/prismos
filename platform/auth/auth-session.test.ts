import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGetSession } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
}));

vi.mock('./auth', () => ({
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
        name: 'Ana Ruiz',
        email: 'ana@example.test',
        role: 'admin',
      },
    });

    await expect(getAuthenticatedUser(new Headers())).resolves.toEqual({
      userId: 'user-1',
      name: 'Ana Ruiz',
      role: 'viewer',
    });
  });

  // A score or a gate decision is stored under this name, so it is never blank.
  it('returns the verified user and supported role, named by email when the name is blank', async () => {
    mockGetSession.mockResolvedValue({
      user: {
        id: 'user-2',
        name: ' ',
        email: 'dana@example.test',
        role: 'director',
      },
    });

    await expect(getAuthenticatedUser(new Headers())).resolves.toEqual({
      userId: 'user-2',
      name: 'dana@example.test',
      role: 'director',
    });
  });

  // Its answer would carry the day's new cookie, which no route passes on.
  it('does not renew the session', async () => {
    mockGetSession.mockResolvedValue(null);
    await getAuthenticatedUser(new Headers());
    expect(mockGetSession).toHaveBeenCalledWith(expect.objectContaining({ query: { disableRefresh: true } }));
  });
});
