import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { parseBody } from '@/composition/data/api/parse-body';
import { GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import { getDb } from '@/db/client';
import { requireAuth, requirePermission } from '@/app/api/dal/_helpers';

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
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get('projectId');
  const reviews = projectId
    ? await dal.gateReviews.listByProject(projectId)
    : await dal.gateReviews.list();
  return NextResponse.json(reviews);
}

export async function POST(req: Request) {
  const { error } = await requirePermission(req, 'run:prism');
  if (error) return error;
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, GateReviewRecordSchema);
  if ('error' in body) return body.error;
  const review = await dal.gateReviews.create(body.data);
  return NextResponse.json(review, { status: 201 });
}
