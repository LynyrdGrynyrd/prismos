import { getAuthenticatedUser } from '@/platform/auth/auth-session';
import type { Permission } from '@/platform/auth/permissions';
import { hasPermission } from '@/platform/auth/permissions';
import { auditScope } from '@/db/audit';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function allowedOrigins(req: Request): Set<string> {
  const allowed = new Set<string>();
  if (URL.canParse(req.url)) allowed.add(new URL(req.url).origin);
  const authUrl = process.env.BETTER_AUTH_URL;
  if (authUrl && URL.canParse(authUrl)) allowed.add(new URL(authUrl).origin);
  return allowed;
}

export function requireSameOrigin(req: Request): Response | null {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) return null;
  const fetchSite = req.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (fetchSite !== undefined && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    return Response.json({ error: 'Cross-origin request refused' }, { status: 403 });
  }
  const origin = req.headers.get('origin')?.trim();
  if (origin !== undefined && !allowedOrigins(req).has(origin)) {
    return Response.json({ error: 'Cross-origin request refused' }, { status: 403 });
  }
  return null;
}

export async function requirePermission(req: Request, permission: Permission) {
  const crossOrigin = requireSameOrigin(req);
  if (crossOrigin) return { user: null, error: crossOrigin };
  const user = await getAuthenticatedUser(req.headers);
  if (!user) return { user: null, error: Response.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!hasPermission(user.role, permission)) {
    return { user: null, error: Response.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  const scope = auditScope.getStore();
  if (scope) scope.actor = user.userId;
  return { user, error: null };
}
