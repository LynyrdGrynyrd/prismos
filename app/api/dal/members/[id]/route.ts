import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { getDb } from '@/db/client';
import { requirePermission } from '@/app/api/dal/_helpers';
import { answerChange, logMemberChange } from '@/app/api/dal/members/_change';
import { removeMember, setMemberRole } from '@/platform/auth/members';
import { RoleRequestSchema } from '@/platform/auth/auth-user';

/** A member's new role, for a director; never their own. */
export const PATCH = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  if (id === user.userId) return NextResponse.json({ error: 'You cannot change your own role.' }, { status: 409 });
  const body = await parseBody(req, RoleRequestSchema);
  if ('error' in body) return body.error;
  return answerChange(await setMemberRole(db, user.userId, id, body.data.role));
});

/** Removes a member, for a director; never themselves. Their sessions end with the account. */
export const DELETE = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  if (id === user.userId) return NextResponse.json({ error: 'You cannot remove yourself.' }, { status: 409 });
  const change = await removeMember(db, user.userId, id);
  if (change === 'done') logMemberChange('member-removed', user.userId, id);
  return answerChange(change);
});
