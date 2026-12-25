import { auth } from './auth';
import type { AuthenticatedUser } from './auth-user';
import { normalizeRole } from './auth-user';

export async function getAuthenticatedUser(headers: Headers): Promise<AuthenticatedUser | null> {
  if (!auth) return null;

  // Better Auth renews a session once a day, with a new cookie on that call's answer. No route passes it on,
  // so renewing here would use up the day's renewal, and the browser's cookie would run out.
  const session = await auth.api.getSession({ headers, query: { disableRefresh: true } });
  if (!session?.user) return null;

  return {
    userId: session.user.id,
    role: normalizeRole((session.user as { role?: unknown }).role),
    name: session.user.name.trim() || session.user.email,
  };
}
