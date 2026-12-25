import { auth } from './auth';
import type { AuthenticatedUser } from './auth-user';
import { normalizeRole } from './auth-user';

export async function getAuthenticatedUser(headers: Headers): Promise<AuthenticatedUser | null> {
  if (!auth) return null;

  const session = await auth.api.getSession({ headers });
  if (!session?.user) return null;

  return {
    userId: session.user.id,
    role: normalizeRole((session.user as { role?: unknown }).role),
    name: session.user.name.trim() || session.user.email,
  };
}
