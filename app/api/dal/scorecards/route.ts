import { NextResponse } from 'next/server';
import { parseBody } from '@/composition/data/api/parse-body';
import { requirePermission } from '@/app/api/dal/_helpers';
import { ScorecardRecordSchema } from '@/modules/strategy/model';
import { routeDal } from '@/app/api/dal/_route-dal';

export async function GET(req: Request) {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const projectId = new URL(req.url).searchParams.get('projectId');
  return NextResponse.json(projectId ? await dal.scorecards.listByProject(projectId) : await dal.scorecards.list());
}

/** Scoring is evaluation work, as PRISM is: evaluators may write scorecards. */
export async function POST(req: Request) {
  const { error } = await requirePermission(req, 'run:prism');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, ScorecardRecordSchema);
  if ('error' in parsed) return parsed.error;
  return NextResponse.json(await dal.scorecards.create(parsed.data), { status: 201 });
}
