export type UserRole = 'director' | 'evaluator' | 'viewer';

export type Permission =
  | 'view:all'
  | 'edit:projects'
  | 'run:prism'
  | 'submit:ideas'
  | 'manage:ideas'
  | 'edit:portfolio-config'
  | 'export:reports'
  | 'manage:users'
  | 'manage:settings';

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  director: [
    'view:all',
    'edit:projects',
    'run:prism',
    'submit:ideas',
    'manage:ideas',
    'edit:portfolio-config',
    'export:reports',
    'manage:users',
    'manage:settings',
  ],
  evaluator: ['view:all', 'run:prism', 'submit:ideas', 'export:reports'],
  viewer: ['view:all', 'submit:ideas', 'export:reports'],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getUserRole(user: { role?: string } | Record<string, unknown>): UserRole {
  const role = typeof user === 'object' && user !== null && 'role' in user ? user.role : undefined;

  if (role === 'director' || role === 'evaluator' || role === 'viewer') {
    return role;
  }

  return 'viewer';
}
