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

  // Behind Caddy, Next names its own address with the visitor's protocol. Asked over https, a port that
  // speaks http fails, and everyone was signed out.
  it('asks its own server over http, whatever the visitor came with', async () => {
    const fetched = vi.fn(async () => Response.json({ user: { id: 'u1', role: 'director' } }));
    vi.stubGlobal('fetch', fetched);
    expect(await getAuthenticatedUserForMiddleware(new NextRequest('https://0.0.0.0:3000/dashboard'))).toEqual({ userId: 'u1', role: 'director' });
    expect(fetched).toHaveBeenCalledWith(new URL('http://0.0.0.0:3000/api/auth/get-session?disableRefresh=true'), expect.anything());
  });
});
