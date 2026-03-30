import { auth } from '@/lib/auth';

export async function requireAuth(req: Request) {
  if (!auth) return null;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user) return null;
  return { userId: session.user.id, role: ((session.user as Record<string, unknown>).role as string) ?? 'viewer' };
}

export async function requireDirector(req: Request) {
  const user = await requireAuth(req);
  if (!user) return { user: null, error: Response.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (user.role !== 'director') return { user: null, error: Response.json({ error: 'Forbidden' }, { status: 403 }) };
  return { user, error: null };
}
