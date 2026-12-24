import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { requirePermission } from '@/app/api/dal/_helpers';
import { ObjectiveSchema } from '@/modules/strategy/model';
import { readAnswer, routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  return readAnswer(dal, await dal.objectives.list());
});

export const POST = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'edit:portfolio-config');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, ObjectiveSchema);
  if ('error' in parsed) return parsed.error;
  return NextResponse.json(await dal.objectives.create(parsed.data), { status: 201 });
});
