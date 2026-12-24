import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { getDb } from '@/db/client';
import { requirePermission } from '@/app/api/dal/_helpers';
import { createInvite, listOpenInvites } from '@/platform/auth/invites';
import { RoleRequestSchema } from '@/platform/auth/auth-user';

/** The open invites (X-05), for a director; never their tokens. */
export const GET = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  return NextResponse.json(await listOpenInvites(db));
});

/** A new invite, for a director. Its token is in this response alone: only its hash is stored. */
export const POST = answer(async (req: Request) => {
  const { user, error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, RoleRequestSchema);
  if ('error' in body) return body.error;
  return NextResponse.json(await createInvite(db, body.data.role, user.userId), { status: 201 });
});
