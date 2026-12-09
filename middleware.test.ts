import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockGetAuthenticatedUser } = vi.hoisted(() => ({
  mockGetAuthenticatedUser: vi.fn(),
}));

vi.mock('@/lib/auth-session-middleware', () => ({
  getAuthenticatedUserForMiddleware: mockGetAuthenticatedUser,
}));

import middleware, { config } from './middleware';

describe('middleware auth protection', () => {
  beforeEach(() => {
    mockGetAuthenticatedUser.mockReset();
    vi.unstubAllEnvs();
  });

  it('skips auth checks when DB mode is disabled', async () => {
    const response = await middleware(new NextRequest('http://localhost/dashboard'));
    const csp = response.headers.get('content-security-policy');

    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("style-src-attr 'unsafe-inline'");
    expect(response.headers.get('x-nonce')).toBeTruthy();
    expect(mockGetAuthenticatedUser).not.toHaveBeenCalled();
  });

  it('forwards the CSP to the request so Next.js can nonce its own scripts', async () => {
    const response = await middleware(new NextRequest('http://localhost/dashboard'));
    const responseCsp = response.headers.get('content-security-policy');
    const forwardedCsp = response.headers.get('x-middleware-request-content-security-policy');
    const nonce = response.headers.get('x-middleware-request-x-nonce');

    expect(forwardedCsp).toBe(responseCsp);
    expect(forwardedCsp).toContain(`'nonce-${nonce}'`);
    expect(forwardedCsp).toContain("'strict-dynamic'");
    expect(forwardedCsp).toContain("style-src 'self' 'unsafe-inline'");
  });

  it('redirects to sign-in when the session is missing', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    mockGetAuthenticatedUser.mockResolvedValue(null);

    const response = await middleware(new NextRequest('http://localhost/dashboard?tab=active'));
    const csp = response.headers.get('content-security-policy');

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost/sign-in?callbackUrl=%2Fdashboard%3Ftab%3Dactive');
    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("style-src-attr 'unsafe-inline'");
  });

  it('redirects even when a stale session cookie is present', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    mockGetAuthenticatedUser.mockResolvedValue(null);

    const request = new NextRequest('http://localhost/portfolio', {
      headers: {
        cookie: 'better-auth.session_token=stale-token',
      },
    });

    const response = await middleware(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost/sign-in?callbackUrl=%2Fportfolio');
    expect(mockGetAuthenticatedUser).toHaveBeenCalledWith(request);
  });

  it('allows the request through when the session is verified', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    mockGetAuthenticatedUser.mockResolvedValue({ userId: 'u1', role: 'viewer' });

    const response = await middleware(new NextRequest('http://localhost/dashboard'));
    const csp = response.headers.get('content-security-policy');

    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("style-src-attr 'unsafe-inline'");
  });

  it('allows public auth routes through while still applying CSP headers', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    mockGetAuthenticatedUser.mockResolvedValue(null);

    const response = await middleware(new NextRequest('http://localhost/sign-in'));
    const csp = response.headers.get('content-security-policy');

    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("style-src-attr 'unsafe-inline'");
    expect(mockGetAuthenticatedUser).not.toHaveBeenCalled();
  });

  it('keeps auth and DAL APIs out of the matcher', () => {
    expect(config.matcher).toEqual([
      '/((?!api/auth|api/dal|api/health|api/ready|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    ]);
  });
});
