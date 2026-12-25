import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { requirePermission } from '@/app/api/dal/_helpers';
import { parseBody } from '@/composition/data/api/parse-body';
import { getDb } from '@/db/client';
import { NewTokenSchema, TOKENS_PER_MEMBER, createApiToken, listApiTokens } from '@/platform/auth/api-tokens';

/** The signed-in member's own API tokens; never the tokens themselves. */
export const GET = answer(async (req: Request) => {
  const { user, error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  return NextResponse.json(await listApiTokens(db, user.userId));
});

/** A new token for the signed-in member. It is in this response alone: only its hash is stored. */
export const POST = answer(async (req: Request) => {
  const { user, error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, NewTokenSchema);
  if ('error' in body) return body.error;
  const created = await createApiToken(db, user.userId, body.data);
  if (!created) return NextResponse.json({ error: `You have ${TOKENS_PER_MEMBER} tokens. Revoke one first.` }, { status: 409 });
  return NextResponse.json(created, { status: 201 });
});
