import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { PostLaunchReviewSchema } from '@/modules/gates/model/post-launch-review';
import { requirePermission } from '@/app/api/dal/_helpers';
import { readAnswer, routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get('projectId');
  const reviews = projectId
    ? await dal.postLaunchReviews.listByProject(projectId)
    : await dal.postLaunchReviews.list();
  return readAnswer(dal, reviews);
});

export const POST = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, PostLaunchReviewSchema);
  if ('error' in body) return body.error;
  const review = await dal.postLaunchReviews.create(body.data);
  return NextResponse.json(review, { status: 201 });
});
