import { asc, eq } from 'drizzle-orm';
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import type * as schema from '@/db/schema';
import { inviteTokens, user } from '@/db/schema';
import { z } from '@/shared/lib/zod';
import { normalizeRole, UserRoleSchema } from './auth-user';

type Db = LibSQLDatabase<typeof schema>;

export const MemberRoleRequestSchema = z.object({ role: UserRoleSchema });

/** The team's accounts (D-19), oldest first: name, email, role and whether two-factor is on. */
export async function listMembers(db: Db) {
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      twoFactorEnabled: user.twoFactorEnabled,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(asc(user.createdAt));
  return rows.map((row) => ({
    ...row,
    role: normalizeRole(row.role),
    twoFactorEnabled: row.twoFactorEnabled === true,
    createdAt: row.createdAt.getTime(),
  }));
}

/** Gives an account a role; false when no account has that id. */
export async function setMemberRole(db: Db, id: string, role: z.output<typeof UserRoleSchema>): Promise<boolean> {
  const updated = await db
    .update(user)
    .set({ role, updatedAt: new Date() })
    .where(eq(user.id, id))
    .returning({ id: user.id });
  return updated.length > 0;
}

/**
 * Removes an account; its sessions, passkeys and two-factor secret go with it (cascades). Invites
 * keep their record but lose the link to it, and the one it signed up with is revoked as well:
 * without its user, a used invite would read as open again. False when no account has that id.
 */
export async function removeMember(db: Db, id: string, now = Date.now()): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.update(inviteTokens).set({ createdBy: null }).where(eq(inviteTokens.createdBy, id));
    await tx.update(inviteTokens).set({ usedBy: null, revokedAt: now }).where(eq(inviteTokens.usedBy, id));
    const removed = await tx.delete(user).where(eq(user.id, id)).returning({ id: user.id });
    return removed.length > 0;
  });
}
