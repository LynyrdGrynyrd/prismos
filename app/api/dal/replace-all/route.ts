import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { REPLACE_ALL_BODY_LIMIT } from '@/composition/data/api/read-body';
import { ReplaceAllSnapshotSchema } from '@/composition/data/replace-all-snapshot';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';
import { copyBeforeReplace } from '@/db/backup';

/** Replaces every shared entity in one transaction. It rewrites everyone's data, so it takes 'manage:settings'. */
export const POST = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'manage:settings');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, ReplaceAllSnapshotSchema, REPLACE_ALL_BODY_LIMIT);
  if ('error' in parsed) return parsed.error;
  await copyBeforeReplace();
  await dal.replaceAll(parsed.data);
  return NextResponse.json({ ok: true });
});
