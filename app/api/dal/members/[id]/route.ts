import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { getDb } from '@/db/client';
import { requirePermission } from '@/app/api/dal/_helpers';
import { removeMember, setMemberRole, type MemberChange } from '@/platform/auth/members';
import { RoleRequestSchema } from '@/platform/auth/auth-user';

const ANSWERS: Record<Exclude<MemberChange, 'done'>, [status: number, error: string]> = {
  'not-found': [404, 'No member has that id'],
  'not-director': [403, 'Forbidden'],
  'last-director': [409, 'The team needs a director.'],
};

function answerChange(change: MemberChange): NextResponse {
  if (change === 'done') return NextResponse.json({ ok: true });
  const [status, error] = ANSWERS[change];
  return NextResponse.json({ error }, { status });
}

/** A member's new role (D-19), for a director; never their own. */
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

/** Removes a member (D-19), for a director; never themselves. Their sessions end with the account. */
export const DELETE = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  if (id === user.userId) return NextResponse.json({ error: 'You cannot remove yourself.' }, { status: 409 });
  return answerChange(await removeMember(db, user.userId, id));
});
