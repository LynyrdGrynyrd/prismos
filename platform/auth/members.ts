import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { and, asc, eq, gt, isNull, like, or } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { inviteTokens, twoFactor, user, verification } from '@/db/schema';
import { normalizeRole, type UserRole } from './auth-user';

/** The team's accounts, oldest first: name, email, role and whether two-factor is on. */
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
 * Who makes a change: a director's account id, or null for whoever runs the server, who needs no account.
 * Every change below reads the role again in its own transaction: the role a request was let in with can
 * be gone by then, as when two directors change each other at once.
 */
type Actor = string | null;

const directorIds = async (tx: Pick<Db, 'select'>) =>
  (await tx.select({ id: user.id }).from(user).where(eq(user.role, 'director'))).map((row) => row.id);

const mayChange = (directors: string[], actorId: Actor) => actorId === null || directors.includes(actorId);

/** Why `actorId` may not give `id` a role (null: remove them), or null when they may. */
async function refusal(tx: Pick<Db, 'select'>, actorId: Actor, id: string, role: UserRole | null): Promise<MemberChange | null> {
  const directors = await directorIds(tx);
  if (!mayChange(directors, actorId)) return 'not-director';
  return role !== 'director' && directors.every((director) => director === id) ? 'last-director' : null;
}

/** Revokes the invites `id` made that nobody has used: only a director may invite, so they end with the role. */
async function revokeOpenInvites(tx: Pick<Db, 'update'>, id: string, now: number): Promise<void> {
  await tx
    .update(inviteTokens)
    .set({ revokedAt: now })
    .where(and(eq(inviteTokens.createdBy, id), isNull(inviteTokens.usedBy), isNull(inviteTokens.revokedAt)));
}

/** How long a password link works (a convention of this app). */
const PASSWORD_LINK_MS = 24 * 60 * 60 * 1000;

/**
 * A password link is a row of Better Auth's `verification` table, which its /reset-password reads. The row's
 * id says it is one and who made it: such a link lets its maker into the account, so it ends with their role.
 */
const LINK_ID = 'password-link:';
const linksMadeBy = (id: string) => like(verification.id, `${LINK_ID}${id}:%`);
const linkFor = (id: string) => and(eq(verification.value, id), like(verification.id, `${LINK_ID}%`));

/** Under what /reset-password looks a token up: Better Auth's 'hashed' (`storeIdentifier` in platform/auth/auth.ts). */
const storedAs = (token: string) => createHash('sha256').update(`reset-password:${token}`).digest('base64url');

/**
 * A link's token, with which a member sets a new password once, for a director. It replaces the link the
 * member had. The token, 32 random bytes, is returned once; only its hash is stored, so the database
 * cannot give a working link away.
 */
export async function createPasswordLink(
  db: Db,
  actorId: Actor,
  id: string,
  now = Date.now(),
): Promise<{ token: string; expiresAt: number } | 'not-found' | 'not-director'> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = now + PASSWORD_LINK_MS;
  return db.transaction(async (tx) => {
    if (!mayChange(await directorIds(tx), actorId)) return 'not-director';
    const [member] = await tx.select({ id: user.id }).from(user).where(eq(user.id, id));
    if (!member) return 'not-found';
    await tx.delete(verification).where(linkFor(id));
    await tx.insert(verification).values({
      id: `${LINK_ID}${actorId ?? 'server'}:${randomUUID()}`,
      identifier: storedAs(token),
      value: id,
      expiresAt: new Date(expiresAt),
      createdAt: new Date(now),
      updatedAt: new Date(now),
    });
    return { token, expiresAt };
  });
}

/** Whether a link's token still works; the password page reads it before showing the form. */
export async function findPasswordLink(db: Db, token: string, now = Date.now()): Promise<boolean> {
  const rows = await db
    .select({ id: verification.id })
    .from(verification)
    .where(and(eq(verification.identifier, storedAs(token)), gt(verification.expiresAt, new Date(now))));
  return rows.length > 0;
}

/** Turns an account's two-factor off without a code, for a director: the phone and the backup codes are lost. */
export async function turnOffTwoFactor(db: Db, actorId: Actor, id: string): Promise<MemberChange> {
  return db.transaction(async (tx) => {
    if (!mayChange(await directorIds(tx), actorId)) return 'not-director';
    await tx.delete(twoFactor).where(eq(twoFactor.userId, id));
    const updated = await tx.update(user).set({ twoFactorEnabled: false, updatedAt: new Date() }).where(eq(user.id, id)).returning({ id: user.id });
    return updated.length > 0 ? 'done' : 'not-found';
  });
}

/** Gives an account a role, for a director; a director always remains, and one who stops being one loses their open invites and password links. */
export async function setMemberRole(db: Db, actorId: Actor, id: string, role: UserRole, now = Date.now()): Promise<MemberChange> {
  return db.transaction(async (tx) => {
    const refused = await refusal(tx, actorId, id, role);
    if (refused) return refused;
    if (role !== 'director') {
      await revokeOpenInvites(tx, id, now);
      await tx.delete(verification).where(linksMadeBy(id));
    }
    const updated = await tx.update(user).set({ role, updatedAt: new Date() }).where(eq(user.id, id)).returning({ id: user.id });
    return updated.length > 0 ? 'done' : 'not-found';
  });
}

/**
 * Removes an account, for a director; a director always remains. Its sessions, passkeys and
 * two-factor secret go with it (cascades). The open invites it made are revoked, so nobody joins on
 * the word of someone who has left, and so is the one it signed up with: without its user, a used
 * invite would read as open again. Every invite keeps its record but loses the link to the account. The
 * password links it made, and the one for it, are gone.
 */
export async function removeMember(db: Db, actorId: Actor, id: string, now = Date.now()): Promise<MemberChange> {
  return db.transaction(async (tx) => {
    const refused = await refusal(tx, actorId, id, null);
    if (refused) return refused;
    await revokeOpenInvites(tx, id, now);
    await tx.delete(verification).where(or(linksMadeBy(id), linkFor(id)));
    await tx.update(inviteTokens).set({ createdBy: null }).where(eq(inviteTokens.createdBy, id));
    await tx.update(inviteTokens).set({ usedBy: null, revokedAt: now }).where(eq(inviteTokens.usedBy, id));
    const removed = await tx.delete(user).where(eq(user.id, id)).returning({ id: user.id });
    return removed.length > 0 ? 'done' : 'not-found';
  });
}
