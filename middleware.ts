import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Auth middleware — active only when NEXT_PUBLIC_AUTH_ENABLED is set.
 * Checks Better Auth session cookie and redirects to /sign-in if missing.
 * Auth API routes are excluded at the matcher level to prevent self-referential fetch.
 */
export default async function middleware(req: NextRequest) {
  // Skip auth check in localStorage mode
  if (!process.env.NEXT_PUBLIC_AUTH_ENABLED) {
    return NextResponse.next();
  }

  // Check for session cookie (Better Auth uses 'better-auth.session_token' by default)
  const sessionToken = req.cookies.get('better-auth.session_token');
  if (!sessionToken) {
    const signInUrl = new URL('/sign-in', req.url);
    signInUrl.searchParams.set('callbackUrl', req.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Exclude: auth API, DAL API (has its own auth), health, sign-in/up, static files
    '/((?!api/auth|api/dal|api/health|sign-in|sign-up|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
  ],
};
