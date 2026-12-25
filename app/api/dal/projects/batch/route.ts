import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';
import { parseBody } from '@/composition/data/api/parse-body';
import { REPLACE_ALL_BODY_LIMIT } from '@/composition/data/api/read-body';
import { ProjectWriteSchema } from '@/composition/data/project-write';
import * as z from '@/shared/lib/zod';

/** Stores several projects, all or none, each over the copy its write names. */
export const POST = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, z.array(ProjectWriteSchema), REPLACE_ALL_BODY_LIMIT);
  if ('error' in parsed) return parsed.error;
  await dal.projects.saveTogether(parsed.data);
  return NextResponse.json({ ok: true });
});
