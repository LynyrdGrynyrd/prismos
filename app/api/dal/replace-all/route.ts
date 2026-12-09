import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { ReplaceAllSnapshotSchema } from '@/composition/data/replace-all-snapshot';
import { getDb } from '@/db/client';
import { requireDirector } from '@/app/api/dal/_helpers';

/** Replaces every shared entity in one transaction. Director only: it rewrites everyone's data. */
export async function POST(req: Request) {
  const { error } = await requireDirector(req);
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = ReplaceAllSnapshotSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid snapshot', paths: parsed.error.issues.map((issue) => issue.path.join('.')) },
      { status: 400 },
    );
  }
  await createDrizzleDAL(db).replaceAll(parsed.data);
  return NextResponse.json({ ok: true });
}
