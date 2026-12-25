import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { and, asc, eq, gt, sql } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { apiTokens } from '@/db/schema';
import * as z from '@/shared/lib/zod';

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long a token may work, in days. */
export const TOKEN_DAYS = [30, 90, 365] as const;

/** The most tokens one member keeps, and the calls one token may make in a minute (PrismOS conventions). */
export const TOKENS_PER_MEMBER = 20;
export const CALLS_PER_MINUTE = 60;
const MINUTE_MS = 60_000;

export const NewTokenSchema = z.object({ name: z.string().trim().min(1).max(60), days: z.literal([...TOKEN_DAYS]) });

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * A new token for a member, or null when they hold `TOKENS_PER_MEMBER`. The token, 32 random bytes after
 * a prefix that secret scanners can find, is returned once; only its SHA-256 is stored.
 */
export async function createApiToken(db: Db, userId: string, { name, days }: z.output<typeof NewTokenSchema>, now = Date.now()) {
  if ((await listApiTokens(db, userId)).length >= TOKENS_PER_MEMBER) return null;
  const token = `prismos_${randomBytes(32).toString('base64url')}`;
  const row = { id: randomUUID(), name, createdAt: now, expiresAt: now + days * DAY_MS };
  await db.insert(apiTokens).values({ ...row, userId, tokenHash: hash(token) });
  return { ...row, token };
}

/** A member's own tokens, oldest first, expired ones too, without anything that would let someone in. */
export function listApiTokens(db: Db, userId: string) {
  return db
    .select({ id: apiTokens.id, name: apiTokens.name, createdAt: apiTokens.createdAt, expiresAt: apiTokens.expiresAt, lastUsedAt: apiTokens.lastUsedAt })
    .from(apiTokens)
    .where(eq(apiTokens.userId, userId))
    .orderBy(asc(apiTokens.createdAt));
}

/** Revokes one of a member's own tokens; false when they have none with that id. */
export async function revokeApiToken(db: Db, userId: string, id: string): Promise<boolean> {
  const revoked = await db.delete(apiTokens).where(and(eq(apiTokens.id, id), eq(apiTokens.userId, userId))).returning({ id: apiTokens.id });
  return revoked.length > 0;
}

/**
 * Counts one call on the token in an Authorization header. 'unknown' for none, a wrong one or an expired
 * one, which a caller cannot tell apart; past `CALLS_PER_MINUTE`, the seconds to wait. Every role may
 * read the whole portfolio, so a working token needs no further check. One statement counts and reads,
 * so calls at the same moment cannot share a place.
 */
export async function countApiCall(db: Db, authorization: string | null, now = Date.now()): Promise<'ok' | 'unknown' | { retryAfter: number }> {
  const token = /^Bearer (prismos_[\w-]{43})$/i.exec(authorization ?? '')?.[1];
  if (token === undefined) return 'unknown';
  const over = sql`${apiTokens.windowStart} <= ${now - MINUTE_MS}`;
  const [used] = await db
    .update(apiTokens)
    .set({
      lastUsedAt: now,
      windowStart: sql`case when ${over} then ${now} else ${apiTokens.windowStart} end`,
      windowCount: sql`case when ${over} then 1 else ${apiTokens.windowCount} + 1 end`,
    })
    .where(and(eq(apiTokens.tokenHash, hash(token)), gt(apiTokens.expiresAt, now)))
    .returning({ start: apiTokens.windowStart, count: apiTokens.windowCount });
  if (!used) return 'unknown';
  return used.count <= CALLS_PER_MINUTE ? 'ok' : { retryAfter: Math.max(1, Math.ceil((used.start + MINUTE_MS - now) / 1000)) };
}
