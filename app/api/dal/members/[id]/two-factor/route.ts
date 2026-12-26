import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { getDb } from '@/db/client';
import { requirePermission } from '@/app/api/dal/_helpers';
import { answerChange, logMemberChange } from '@/app/api/dal/members/_change';
import { turnOffTwoFactor } from '@/platform/auth/members';

/** Turns off the two-factor of a member who lost their phone and backup codes, for a director; never their own. */
export const DELETE = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  // The Security page asks for the password; a stolen session must not get around that.
  if (id === user.userId) return NextResponse.json({ error: 'Turn off your own two-factor under Security.' }, { status: 409 });
  const change = await turnOffTwoFactor(db, user.userId, id);
  if (change === 'done') logMemberChange('two-factor-off', user.userId, id);
  return answerChange(change);
});
