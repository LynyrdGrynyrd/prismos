import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAuthenticatedUserForMiddleware } from '../auth-session-middleware';

describe('getAuthenticatedUserForMiddleware', () => {
  afterEach(() => vi.unstubAllGlobals());

  // The proxy cannot hand a renewed cookie to the browser: spending the day's renewal here signed people out after a week.
  it('looks the session up without renewing it', async () => {
    const fetched = vi.fn(async () => Response.json({ user: { id: 'u1', role: 'director' } }));
    vi.stubGlobal('fetch', fetched);
    expect(await getAuthenticatedUserForMiddleware(new NextRequest('https://prismos.example/dashboard'))).toEqual({ userId: 'u1', role: 'director' });
    expect(fetched).toHaveBeenCalledWith(new URL('https://prismos.example/api/auth/get-session?disableRefresh=true'), expect.anything());
  });
});
