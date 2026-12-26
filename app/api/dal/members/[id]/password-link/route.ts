import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { getDb } from '@/db/client';
import { requirePermission } from '@/app/api/dal/_helpers';
import { answerChange, logMemberChange } from '@/app/api/dal/members/_change';
import { createPasswordLink } from '@/platform/auth/members';

/** A link's token for a member who lost their password, for a director; never their own. The answer is the only time it is given. */
export const POST = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  // The Security page asks for the current password; a stolen session must not get around that.
  if (id === user.userId) return NextResponse.json({ error: 'Change your own password under Security.' }, { status: 409 });
  const made = await createPasswordLink(db, user.userId, id);
  if (typeof made === 'string') return answerChange(made);
  logMemberChange('password-link', user.userId, id);
  return NextResponse.json(made, { status: 201 });
});
