import { NextResponse } from 'next/server';
import { parseBody } from '@/composition/data/api/parse-body';
import { GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';

export async function GET(req: Request) {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get('projectId');
  const reviews = projectId
    ? await dal.gateReviews.listByProject(projectId)
    : await dal.gateReviews.list();
  return NextResponse.json(reviews);
}

export async function POST(req: Request) {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, GateReviewRecordSchema);
  if ('error' in body) return body.error;
  const review = await dal.gateReviews.create(body.data);
  return NextResponse.json(review, { status: 201 });
}
