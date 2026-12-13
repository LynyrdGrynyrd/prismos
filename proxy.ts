import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

// Pages a visitor reaches before having a session: the two-factor step comes after the password (X-05).
const PUBLIC_AUTH_ROUTES = new Set(['/sign-in', '/sign-in/two-factor', '/sign-up']);

function createNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

function createCsp(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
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

  if (!isAuthEnabled() || PUBLIC_AUTH_ROUTES.has(req.nextUrl.pathname)) {
    return applySecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
  }

  // Proxy runs on Node in Next 16, so it asks Better Auth directly, as the API routes do. Loaded on
  // demand, so a localStorage build never loads the auth and database code.
  const { getAuthenticatedUser } = await import('@/platform/auth/auth-session');
  // A session lookup that fails (database down) logs the error and sends the user to sign-in.
  const user = await getAuthenticatedUser(req.headers).catch((error: unknown) => {
    console.error('[proxy] Session lookup failed; treating the request as signed out.', error);
    return null;
  });
  if (!user) {
    const signInUrl = new URL('/sign-in', req.url);
    signInUrl.searchParams.set('callbackUrl', `${req.nextUrl.pathname}${req.nextUrl.search}`);
    return applySecurityHeaders(NextResponse.redirect(signInUrl), csp);
  }

  return applySecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
}

export const config = {
  matcher: [
    // Exclude: auth API, DAL API (has its own auth), health and readiness probes, and static files
    '/((?!api/auth|api/dal|api/health|api/ready|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
  ],
};
