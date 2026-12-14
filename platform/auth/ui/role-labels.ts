import type { UserRole } from '@/platform/auth/permissions';

/** The roles a director can invite, in the order the Team tab offers them, with their names on screen. */
export const ROLES: readonly [UserRole, string][] = [
  ['evaluator', 'Evaluator'],
  ['viewer', 'Viewer'],
  ['director', 'Director'],
];

export const roleLabel = (role: string) => ROLES.find(([value]) => value === role)?.[1] ?? role;
