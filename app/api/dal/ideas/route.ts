import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { countIdea } from '@/composition/data/api/idea-limit';
import { parseBody } from '@/composition/data/api/parse-body';
import { IDEA_BODY_LIMIT } from '@/composition/data/api/read-body';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import { requirePermission } from '@/app/api/dal/_helpers';
import { hasPermission } from '@/platform/auth/permissions';
import { readAnswer, routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  return readAnswer(dal, await dal.ideas.list());
});

export const POST = answer(async (req: Request) => {
  const { user, error } = await requirePermission(req, 'submit:ideas');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, IdeaModelSchema, IDEA_BODY_LIMIT);
  if ('error' in body) return body.error;
  const { data } = body;
  const mayReview = hasPermission(user.role, 'manage:ideas');
  if (!mayReview) countIdea(user.userId);
  // A member submits an idea in their own name and leaves the review of it to those who may review.
  const idea = await dal.ideas.create(
    mayReview
      ? data
      : {
          id: data.id,
          title: data.title,
          description: data.description,
          submittedBy: user.name,
          submittedAt: data.submittedAt,
          status: 'submitted',
          ...(data.tags === undefined ? {} : { tags: data.tags }),
          ...(data.score === undefined ? {} : { score: data.score }),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        },
  );
  return NextResponse.json(idea, { status: 201 });
});
