import { auth } from '@/lib/auth';
import type { AuthenticatedUser } from '@/lib/auth-user';
import { normalizeRole } from '@/lib/auth-user';

export async function getAuthenticatedUser(headers: Headers): Promise<AuthenticatedUser | null> {
  if (!auth) return null;

  const session = await auth.api.getSession({ headers });
  if (!session?.user) return null;

  return {
    userId: session.user.id,
    role: normalizeRole((session.user as Record<string, unknown>).role),
  };
}
