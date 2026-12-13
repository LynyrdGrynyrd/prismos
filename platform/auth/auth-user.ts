import { z } from '@/shared/lib/zod';

export const UserRoleSchema = z.enum(['director', 'evaluator', 'viewer']);
export type UserRole = z.output<typeof UserRoleSchema>;

export interface AuthenticatedUser {
  userId: string;
  role: UserRole;
}

const roleOrViewer = UserRoleSchema.catch('viewer');

/** A stored role as itself; anything else, a missing role included, as the least privileged. */
export function normalizeRole(role: unknown): UserRole {
  return roleOrViewer.parse(role);
}
