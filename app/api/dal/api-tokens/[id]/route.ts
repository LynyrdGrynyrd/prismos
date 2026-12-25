import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { getDb } from '@/db/client';
import { requirePermission } from '@/app/api/dal/_helpers';
import { revokeApiToken } from '@/platform/auth/api-tokens';

/** Revokes one of the signed-in member's own API tokens: it stops working at once. */
export const DELETE = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  if (!(await revokeApiToken(db, user.userId, id))) return NextResponse.json({ error: 'You have no token with that id' }, { status: 404 });
  return NextResponse.json({ ok: true });
});
