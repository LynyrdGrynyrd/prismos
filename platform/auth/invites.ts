import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { and, eq, gt, isNull, lt, or } from 'drizzle-orm';
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import type * as schema from '@/db/schema';
import { inviteTokens } from '@/db/schema';
import { z } from '@/shared/lib/zod';

/** How long an invite link works (X-05; a PrismOS convention). */
export const INVITE_DAYS = 7;

export const InviteRoleSchema = z.enum(['director', 'evaluator', 'viewer']);
export type InviteRole = z.output<typeof InviteRoleSchema>;
export const InviteRequestSchema = z.object({ role: InviteRoleSchema });

type Db = LibSQLDatabase<typeof schema>;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * How long a claim holds an invite before its sign-up names the user. Better Auth inserts the user
 * after the claim, outside any transaction, so a sign-up that fails in between leaves a claim with
 * no user; after this, the invite is open again.
 */
const CLAIM_MS = 60_000;

/** An open invite: no user yet and no live claim, not revoked, not expired. */
const open = (now: number) =>
  and(
    isNull(inviteTokens.usedBy),
    or(isNull(inviteTokens.usedAt), lt(inviteTokens.usedAt, now - CLAIM_MS)),
    isNull(inviteTokens.revokedAt),
    gt(inviteTokens.expiresAt, now),
  );

/**
 * A new invite. The token, 32 random bytes in base64url, is returned once for the link; only its
 * SHA-256 is stored, so the database cannot give a working link away.
 */
export async function createInvite(db: Db, role: InviteRole, createdBy: string | null, now = Date.now()) {
  const token = randomBytes(32).toString('base64url');
  const invite = { id: randomUUID(), role, expiresAt: now + INVITE_DAYS * 24 * 60 * 60 * 1000, createdAt: now };
  await db.insert(inviteTokens).values({ ...invite, token: hash(token), createdBy });
  return { ...invite, token };
}

/** The open invites, newest first, without anything that would make a link. */
export async function listOpenInvites(db: Db, now = Date.now()) {
  const rows = await db
    .select({ id: inviteTokens.id, role: inviteTokens.role, expiresAt: inviteTokens.expiresAt, createdAt: inviteTokens.createdAt })
    .from(inviteTokens)
    .where(open(now));
  return rows
    .map((row) => ({ ...row, role: InviteRoleSchema.catch('viewer').parse(row.role) }))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

/** Revokes an open invite; false when there is none with that id. */
export async function revokeInvite(db: Db, id: string, now = Date.now()): Promise<boolean> {
  const revoked = await db
    .update(inviteTokens)
    .set({ revokedAt: now })
    .where(and(eq(inviteTokens.id, id), open(now)))
    .returning({ id: inviteTokens.id });
  return revoked.length > 0;
}

/** The open invite a link's token names, or null; the sign-up page reads it before showing the form. */
export async function findOpenInvite(db: Db, token: string, now = Date.now()) {
  const [row] = await db
    .select({ id: inviteTokens.id, role: inviteTokens.role })
    .from(inviteTokens)
    .where(and(eq(inviteTokens.token, hash(token)), open(now)));
  return row ? { id: row.id, role: InviteRoleSchema.catch('viewer').parse(row.role) } : null;
}

/**
 * Claims an open invite for a sign-up, or returns null. One conditional update, so two sign-ups
 * with the same link cannot both claim it. `usedBy` follows once the user exists (recordInviteUser);
 * until then the claim lasts CLAIM_MS.
 */
export async function claimInvite(db: Db, token: string, now = Date.now()) {
  const [row] = await db
    .update(inviteTokens)
    .set({ usedAt: now })
    .where(and(eq(inviteTokens.token, hash(token)), open(now)))
    .returning({ id: inviteTokens.id, role: inviteTokens.role });
  return row ? { id: row.id, role: InviteRoleSchema.catch('viewer').parse(row.role) } : null;
}

/** Names the user a claimed invite created. */
export async function recordInviteUser(db: Db, token: string, userId: string): Promise<void> {
  await db.update(inviteTokens).set({ usedBy: userId }).where(and(eq(inviteTokens.token, hash(token)), isNull(inviteTokens.usedBy)));
}
