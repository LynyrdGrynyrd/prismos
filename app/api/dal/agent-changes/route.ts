import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { requirePermission } from '@/app/api/dal/_helpers';
import { listChanges } from '@/composition/public-api/undo-change';
import { getDb } from '@/db/client';

/** What agents changed, the latest first: a page of all of it, or with `?record=` of one project or idea; `?before=` gives the page after that change. */
export const GET = answer(async (req: Request) => {
  const { user, error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { searchParams } = new URL(req.url);
  return NextResponse.json(await listChanges(db, user, { record: searchParams.get('record') ?? undefined, before: searchParams.get('before') ?? undefined }));
});
