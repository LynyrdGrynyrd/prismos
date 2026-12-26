import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { requirePermission } from '@/app/api/dal/_helpers';
import { listChanges } from '@/composition/public-api/undo-change';
import { getDb } from '@/db/client';

/** What agents changed, the latest first: all of it, or with `?record=` in one project or idea. */
export const GET = answer(async (req: Request) => {
  const { user, error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const record = new URL(req.url).searchParams.get('record') ?? undefined;
  return NextResponse.json(await listChanges(db, user.role, record));
});
