import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { inviteTokens, user } from '@/db/schema';
import { normalizeRole, type UserRole } from './auth-user';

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

/** What came of a change to a member: `not-director` when the one making it no longer is one, `last-director` when it would leave none. */
export type MemberChange = 'done' | 'not-found' | 'not-director' | 'last-director';

/**
 * Why `actorId` may not give `id` a role (null: remove them), or null when they may. Read it in the
 * transaction that makes the change: the role a request was let in with can be gone by then, as
 * when two directors change each other at once.
 */
async function refusal(tx: Pick<Db, 'select'>, actorId: string, id: string, role: UserRole | null): Promise<MemberChange | null> {
  const directors = (await tx.select({ id: user.id }).from(user).where(eq(user.role, 'director'))).map((row) => row.id);
  if (!directors.includes(actorId)) return 'not-director';
  return role !== 'director' && directors.every((director) => director === id) ? 'last-director' : null;
}

/** Revokes the invites `id` made that nobody has used: only a director may invite, so they end with the role. */
async function revokeOpenInvites(tx: Pick<Db, 'update'>, id: string, now: number): Promise<void> {
  await tx
    .update(inviteTokens)
    .set({ revokedAt: now })
    .where(and(eq(inviteTokens.createdBy, id), isNull(inviteTokens.usedBy), isNull(inviteTokens.revokedAt)));
}

/** Gives an account a role, for a director; a director always remains, and one who stops being one loses their open invites. */
export async function setMemberRole(db: Db, actorId: string, id: string, role: UserRole, now = Date.now()): Promise<MemberChange> {
  return db.transaction(async (tx) => {
    const refused = await refusal(tx, actorId, id, role);
    if (refused) return refused;
    if (role !== 'director') await revokeOpenInvites(tx, id, now);
    const updated = await tx.update(user).set({ role, updatedAt: new Date() }).where(eq(user.id, id)).returning({ id: user.id });
    return updated.length > 0 ? 'done' : 'not-found';
  });
}

/**
 * Removes an account, for a director; a director always remains. Its sessions, passkeys and
 * two-factor secret go with it (cascades). The open invites it made are revoked, so nobody joins on
 * the word of someone who has left, and so is the one it signed up with: without its user, a used
 * invite would read as open again. Every invite keeps its record but loses the link to the account.
 */
export async function removeMember(db: Db, actorId: string, id: string, now = Date.now()): Promise<MemberChange> {
  return db.transaction(async (tx) => {
    const refused = await refusal(tx, actorId, id, null);
    if (refused) return refused;
    await revokeOpenInvites(tx, id, now);
    await tx.update(inviteTokens).set({ createdBy: null }).where(eq(inviteTokens.createdBy, id));
    await tx.update(inviteTokens).set({ usedBy: null, revokedAt: now }).where(eq(inviteTokens.usedBy, id));
    const removed = await tx.delete(user).where(eq(user.id, id)).returning({ id: user.id });
    return removed.length > 0 ? 'done' : 'not-found';
  });
}
