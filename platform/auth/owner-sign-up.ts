import { count } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { user } from '@/db/schema';

/**
 * Whether a sign-up without an invite link can succeed: only the owner's, before any account exists
 * (the user-create hook in platform/auth/auth.ts). The sign-in and sign-up pages read it, so neither
 * offers a form that cannot succeed (D-16).
 */
export async function isOwnerSignUpOpen(): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  const [row] = await db.select({ n: count() }).from(user);
  return row?.n === 0;
}
