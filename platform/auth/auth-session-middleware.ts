import type { NextRequest } from 'next/server';
import type { AuthenticatedUser } from './auth-user';
import { normalizeRole } from './auth-user';

interface SessionResponse {
  user?: {
    id?: string;
    role?: unknown;
  };
}

export async function getAuthenticatedUserForMiddleware(req: NextRequest): Promise<Omit<AuthenticatedUser, 'name'> | null> {
  // Better Auth renews a session once a day, with a new cookie on that answer, which stops here. The page asks
  // for itself, so the renewal is left to it; spent here, the browser's cookie would run out after a week.
  const response = await fetch(new URL('/api/auth/get-session?disableRefresh=true', req.url), {
    headers: req.headers,
    cache: 'no-store',
  });

  if (!response.ok) return null;

  const session = await response.json() as SessionResponse | null;
  if (!session?.user?.id) return null;

  return {
    userId: session.user.id,
    role: normalizeRole(session.user.role),
  };
}
