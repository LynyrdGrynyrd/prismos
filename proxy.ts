import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getAuthenticatedUserForMiddleware } from '@/platform/auth/auth-session-middleware';
import { safeCallbackUrl } from '@/platform/auth/safe-callback-url';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

// Pages for a visitor without a session; a signed-in one is sent on to where they were going.
const SIGNED_OUT_ROUTES = new Set(['/sign-in', '/sign-up']);
// Pages for anyone. The two-factor step comes after the password and before the session. A password link
// also opens in a browser that is still signed in, whose owner may have forgotten the password.
const OPEN_ROUTES = new Set(['/sign-in/two-factor', '/reset-password']);

function createNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

function createCsp(nonce: string) {
  // React's development build evals; the production one never does.
  const evalInDevelopment = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${evalInDevelopment}`,
    // Inline styles stay allowed: sonner and Radix inject <style> elements
    // without a nonce. Scripts carry the real protection.
    "style-src 'self' 'unsafe-inline'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

// The nonce travels on the request only (the root layout reads it there), never on the response.
function applySecurityHeaders(response: NextResponse, csp: string) {
  response.headers.set('Content-Security-Policy', csp);
  // It binds every port of the host, so on a home server it would shut out the server's own http pages:
  // PRISMOS_HSTS=off leaves it out. Read at run time, which a header in next.config.ts is not.
  if (process.env.PRISMOS_HSTS !== 'off') response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  return response;
}

/**
 * Auth middleware — active only when isAuthEnabled().
 * Verifies the Better Auth session and redirects to /sign-in if invalid.
 * Auth/DAL APIs and static assets are excluded at the matcher level.
 */
export default async function proxy(req: NextRequest) {
  const nonce = createNonce();
  const csp = createCsp(nonce);
  // Next.js reads the nonce from the request's CSP header and adds it to its own
  // <script> tags. That only happens for dynamically rendered pages, which is why
  // the root layout reads headers().
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const path = req.nextUrl.pathname;
  if (!isAuthEnabled() || OPEN_ROUTES.has(path)) {
    return applySecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
  }

  // Asked over HTTP, never through Better Auth directly: Netlify bundles the proxy as an edge
  // function and fails the build on the database driver's native addon. A lookup that fails logs
  // the error and sends the user to sign-in.
  const user = await getAuthenticatedUserForMiddleware(req).catch((error: unknown) => {
    console.error('[proxy] Session lookup failed; treating the request as signed out.', error);
    return null;
  });
  if (SIGNED_OUT_ROUTES.has(path)) {
    if (!user) return applySecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
    const next = new URL(safeCallbackUrl(req.nextUrl.searchParams.get('callbackUrl')), req.url);
    return applySecurityHeaders(NextResponse.redirect(next), csp);
  }
  if (!user) {
    const signInUrl = new URL('/sign-in', req.url);
    signInUrl.searchParams.set('callbackUrl', `${req.nextUrl.pathname}${req.nextUrl.search}`);
    return applySecurityHeaders(NextResponse.redirect(signInUrl), csp);
  }

  return applySecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
}

export const config = {
  matcher: [
    // Exclude: auth API, DAL API (has its own auth), the read-only API and MCP (tokens), health and readiness probes, and the files in public/,
    // which all sit at the root: an extension deeper down is a project id, and that page needs both checks.
    '/((?!api/auth|api/dal|api/v1|api/mcp|api/health|api/ready|_next|[^/?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
  ],
};
