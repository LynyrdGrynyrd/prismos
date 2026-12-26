import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { requirePermission } from '@/app/api/dal/_helpers';
import { undoChange } from '@/composition/public-api/undo-change';
import { getDb } from '@/db/client';

/** Takes one change of an agent back, for a member whose role may do the same by hand. `kept` names what stays, since somebody has changed it. */
export const POST = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  return NextResponse.json(await undoChange(db, id, user));
});
