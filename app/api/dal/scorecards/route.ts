import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { parseBody } from '@/composition/data/api/parse-body';
import { getDb } from '@/db/client';
import { requireAuth, requirePermission } from '@/app/api/dal/_helpers';
import { ScorecardRecordSchema } from '@/modules/strategy/model';

function getDal() {
  const db = getDb();
  if (!db) return null;
  return createDrizzleDAL(db);
}

export async function GET(req: Request) {
  const user = await requireAuth(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const projectId = new URL(req.url).searchParams.get('projectId');
  return NextResponse.json(projectId ? await dal.scorecards.listByProject(projectId) : await dal.scorecards.list());
}

/** Scoring is evaluation work, as PRISM is: evaluators may write scorecards. */
export async function POST(req: Request) {
  const { error } = await requirePermission(req, 'run:prism');
  if (error) return error;
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, ScorecardRecordSchema);
  if ('error' in parsed) return parsed.error;
  return NextResponse.json(await dal.scorecards.create(parsed.data), { status: 201 });
}
