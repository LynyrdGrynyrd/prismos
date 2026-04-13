export type AuthenticatedRole = 'director' | 'evaluator' | 'viewer';

export interface AuthenticatedUser {
  userId: string;
  role: AuthenticatedRole;
}

export function normalizeRole(role: unknown): AuthenticatedRole {
  if (role === 'director' || role === 'evaluator' || role === 'viewer') {
    return role;
  }

  return 'viewer';
}
