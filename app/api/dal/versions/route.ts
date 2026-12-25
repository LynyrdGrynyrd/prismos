import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';
import type { TeamVersions } from '@/composition/data/dal';

/** What an open page asks to find what colleagues stored: each kind's version, and who is asking, whose role may have changed. */
export const GET = answer(async (req: Request) => {
  const { user, error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { userId: id, name, role } = user;
  return NextResponse.json({ viewer: { id, name, role }, versions: await dal.versions() } satisfies TeamVersions);
});
