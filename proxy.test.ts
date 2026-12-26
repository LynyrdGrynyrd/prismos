import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockGetAuthenticatedUser } = vi.hoisted(() => ({
  mockGetAuthenticatedUser: vi.fn(),
}));

vi.mock('@/platform/auth/auth-session-middleware', () => ({
  getAuthenticatedUserForMiddleware: mockGetAuthenticatedUser,
}));

import proxy, { config } from './proxy';

describe('proxy auth protection', () => {
  beforeEach(() => {
    mockGetAuthenticatedUser.mockReset();
    vi.unstubAllEnvs();
  });

  it('skips auth checks when DB mode is disabled', async () => {
    const response = await proxy(new NextRequest('http://localhost/dashboard'));
    const csp = response.headers.get('content-security-policy');

    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("style-src-attr 'unsafe-inline'");
    expect(response.headers.get('x-nonce')).toBeNull();
    expect(mockGetAuthenticatedUser).not.toHaveBeenCalled();
  });

  it('forwards the CSP to the request so Next.js can nonce its own scripts', async () => {
    const response = await proxy(new NextRequest('http://localhost/dashboard'));
    const responseCsp = response.headers.get('content-security-policy');
    const forwardedCsp = response.headers.get('x-middleware-request-content-security-policy');
    const nonce = response.headers.get('x-middleware-request-x-nonce');

    expect(forwardedCsp).toBe(responseCsp);
    expect(forwardedCsp).toContain(`'nonce-${nonce}'`);
    expect(forwardedCsp).toContain("'strict-dynamic'");
    expect(forwardedCsp).toContain("style-src 'self' 'unsafe-inline'");
  });

  it("allows eval only in development, where React's build needs it", async () => {
    const policy = async () => (await proxy(new NextRequest('http://localhost/dashboard'))).headers.get('content-security-policy');
    expect(await policy()).not.toContain('unsafe-eval');
    vi.stubEnv('NODE_ENV', 'development');
    expect(await policy()).toMatch(/script-src [^;]*'unsafe-eval'/);
  });

  it('asks for https from then on, unless PRISMOS_HSTS is off', async () => {
    const hsts = async () => (await proxy(new NextRequest('http://localhost/dashboard'))).headers.get('strict-transport-security');
    expect(await hsts()).toBe('max-age=63072000; includeSubDomains');
    vi.stubEnv('PRISMOS_HSTS', 'off');
    expect(await hsts()).toBeNull();
  });

  it('treats any value but "true" as auth off', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'false');

    const response = await proxy(new NextRequest('http://localhost/dashboard'));

    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(mockGetAuthenticatedUser).not.toHaveBeenCalled();
  });

  it('redirects to sign-in when the session is missing', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    mockGetAuthenticatedUser.mockResolvedValue(null);

    const response = await proxy(new NextRequest('http://localhost/dashboard?tab=active'));
    const csp = response.headers.get('content-security-policy');

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost/sign-in?callbackUrl=%2Fdashboard%3Ftab%3Dactive');
    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("style-src-attr 'unsafe-inline'");
  });

  it('logs a failed session lookup and redirects to sign-in', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    const failure = new Error('database is down');
    mockGetAuthenticatedUser.mockRejectedValue(failure);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await proxy(new NextRequest('http://localhost/dashboard'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost/sign-in?callbackUrl=%2Fdashboard');
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('[proxy] Session lookup failed'), failure);
    consoleError.mockRestore();
  });

  it('redirects even when a stale session cookie is present', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    mockGetAuthenticatedUser.mockResolvedValue(null);

    const request = new NextRequest('http://localhost/portfolio', {
      headers: {
        cookie: 'better-auth.session_token=stale-token',
      },
    });

    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost/sign-in?callbackUrl=%2Fportfolio');
    expect(mockGetAuthenticatedUser).toHaveBeenCalledWith(request);
  });

  it('allows the request through when the session is verified', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    mockGetAuthenticatedUser.mockResolvedValue({ userId: 'u1', role: 'viewer' });

    const response = await proxy(new NextRequest('http://localhost/dashboard'));
    const csp = response.headers.get('content-security-policy');

    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("style-src-attr 'unsafe-inline'");
  });

  it('allows public auth routes through while still applying CSP headers', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    mockGetAuthenticatedUser.mockResolvedValue(null);

    const response = await proxy(new NextRequest('http://localhost/sign-in'));
    const csp = response.headers.get('content-security-policy');

    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("style-src-attr 'unsafe-inline'");
  });

  it.each(['/sign-up?token=abc', '/sign-in/two-factor?callbackUrl=%2Fpipeline'])(
    'lets %s through without a session: sign-up by link and the two-factor step come before one',
    async (url) => {
      vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
      mockGetAuthenticatedUser.mockResolvedValue(null);

      const response = await proxy(new NextRequest(`http://localhost${url}`));

      expect(response.headers.get('x-middleware-next')).toBe('1');
    },
  );

  // A password link must open in a browser that is still signed in too, as when only the password is forgotten.
  it.each(['/sign-in/two-factor?callbackUrl=%2Fpipeline', '/reset-password?token=abc'])('shows %s to anyone, without looking a session up', async (url) => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');

    const response = await proxy(new NextRequest(`http://localhost${url}`));

    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(mockGetAuthenticatedUser).not.toHaveBeenCalled();
  });

  // Sign-in and sign-up showed their forms to a signed-in visitor.
  it.each([
    ['/sign-in?callbackUrl=%2Fpipeline', 'http://localhost/pipeline'],
    ['/sign-up', 'http://localhost/dashboard'],
    ['/sign-in?callbackUrl=https%3A%2F%2Fevil.example', 'http://localhost/dashboard'],
  ])('sends a signed-in visitor on from %s to %s', async (url, location) => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    mockGetAuthenticatedUser.mockResolvedValue({ id: 'u1', role: 'director' });

    const response = await proxy(new NextRequest(`http://localhost${url}`));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(location);
    expect(response.headers.get('content-security-policy')).toContain("script-src 'self' 'nonce-");
  });

  it('runs on every page, whatever a project id looks like, and on no API or static file', () => {
    const [matcher] = config.matcher;
    const runsOn = (path: string) => new RegExp(`^${matcher}$`).test(path);
    for (const page of ['/', '/dashboard', '/pipeline/p-1', '/pipeline/a.js', '/pipeline/report.csv/prism', '/sign-in']) expect(runsOn(page), page).toBe(true);
    for (const other of ['/api/auth/get-session', '/api/dal/projects', '/api/health', '/_next/static/chunks/a.js', '/sw.js', '/icon.svg', '/landing.webp', '/prismos-import-template.csv']) {
      expect(runsOn(other), other).toBe(false);
    }
  });
});
