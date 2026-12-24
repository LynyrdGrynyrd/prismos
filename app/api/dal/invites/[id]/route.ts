import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { getDb } from '@/db/client';
import { requirePermission } from '@/app/api/dal/_helpers';
import { revokeInvite } from '@/platform/auth/invites';

/** Revokes an open invite (X-05), for a director: its link stops working. */
export const DELETE = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  if (!(await revokeInvite(db, id))) return NextResponse.json({ error: 'No open invite has that id' }, { status: 404 });
  return NextResponse.json({ ok: true });
});
