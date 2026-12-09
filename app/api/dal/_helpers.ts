import { getAuthenticatedUser } from '@/platform/auth/auth-session';
import type { Permission } from '@/platform/auth/permissions';
import { hasPermission } from '@/platform/auth/permissions';

export async function requireAuth(req: Request) {
  return getAuthenticatedUser(req.headers);
}

export async function requireDirector(req: Request) {
  const user = await requireAuth(req);
  if (!user) return { user: null, error: Response.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (user.role !== 'director') return { user: null, error: Response.json({ error: 'Forbidden' }, { status: 403 }) };
  return { user, error: null };
}

export async function requirePermission(req: Request, permission: Permission) {
  const user = await requireAuth(req);
  if (!user) return { user: null, error: Response.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!hasPermission(user.role, permission)) {
    return { user: null, error: Response.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  return { user, error: null };
}
