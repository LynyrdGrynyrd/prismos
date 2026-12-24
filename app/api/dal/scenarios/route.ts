import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { ScenarioSchema } from '@/modules/scenarios/model/scenario';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const scenarios = await dal.scenarios.list();
  return NextResponse.json(scenarios);
});

export const POST = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, ScenarioSchema);
  if ('error' in body) return body.error;
  const scenario = await dal.scenarios.create(body.data);
  return NextResponse.json(scenario, { status: 201 });
});
