import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { getDb } from '@/db/client';
import { requirePermission } from '@/app/api/dal/_helpers';
import { listMembers } from '@/platform/auth/members';

/** The team's members (D-19), for a director. */
export const GET = answer(async (req: Request) => {
  const { user, error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  // `you` marks the director asking: the Team tab offers them no change to their own account.
  return NextResponse.json((await listMembers(db)).map((member) => ({ ...member, you: member.id === user.userId })));
});
