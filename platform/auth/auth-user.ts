import * as z from '@/shared/lib/zod';

export const UserRoleSchema = z.enum(['director', 'evaluator', 'viewer']);
export type UserRole = z.output<typeof UserRoleSchema>;

/** A role a director gives: a member's new role (D-19) or an invite's (X-05). */
export const RoleRequestSchema = z.object({ role: UserRoleSchema });

export interface AuthenticatedUser {
  userId: string;
  role: UserRole;
}

const roleOrViewer = UserRoleSchema.catch('viewer');

/** A stored role as itself; anything else, a missing role included, as the least privileged. */
export function normalizeRole(role: unknown): UserRole {
  return roleOrViewer.parse(role);
}
