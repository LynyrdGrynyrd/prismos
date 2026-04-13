import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getAuthenticatedUserForMiddleware } from '@/lib/auth-session-middleware';

const PUBLIC_AUTH_ROUTES = new Set(['/sign-in', '/sign-up']);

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
    `script-src 'self' 'nonce-${nonce}'`,
    "style-src 'self'",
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

function applySecurityHeaders(response: NextResponse, csp: string, nonce: string) {
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('x-nonce', nonce);
  return response;
}

/**
 * Auth middleware — active only when NEXT_PUBLIC_AUTH_ENABLED is set.
 * Verifies the Better Auth session and redirects to /sign-in if invalid.
 * Auth/DAL APIs and static assets are excluded at the matcher level.
 */
export default async function middleware(req: NextRequest) {
  const nonce = createNonce();
  const csp = createCsp(nonce);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('x-nonce', nonce);

  if (!process.env.NEXT_PUBLIC_AUTH_ENABLED || PUBLIC_AUTH_ROUTES.has(req.nextUrl.pathname)) {
    return applySecurityHeaders(
      NextResponse.next({ request: { headers: requestHeaders } }),
      csp,
      nonce,
    );
  }

  const user = await getAuthenticatedUserForMiddleware(req);
  if (!user) {
    const signInUrl = new URL('/sign-in', req.url);
    signInUrl.searchParams.set('callbackUrl', `${req.nextUrl.pathname}${req.nextUrl.search}`);
    return applySecurityHeaders(NextResponse.redirect(signInUrl), csp, nonce);
  }

  return applySecurityHeaders(
    NextResponse.next({ request: { headers: requestHeaders } }),
    csp,
    nonce,
  );
}

export const config = {
  matcher: [
    // Exclude: auth API, DAL API (has its own auth), health, and static files
    '/((?!api/auth|api/dal|api/health|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
  ],
};
