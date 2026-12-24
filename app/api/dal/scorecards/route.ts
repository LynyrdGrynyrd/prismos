import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { ownScorecard } from '@/composition/data/api/own-scores';
import { requirePermission } from '@/app/api/dal/_helpers';
import { hasPermission } from '@/platform/auth/permissions';
import { ScorecardRecordSchema } from '@/modules/strategy/model';
import { readAnswer, routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const projectId = new URL(req.url).searchParams.get('projectId');
  return readAnswer(dal, projectId ? await dal.scorecards.listByProject(projectId) : await dal.scorecards.list());
});

/** Scoring is evaluation work, as PRISM is: an evaluator may start a project's scorecard, with their own row. */
export const POST = answer(async (req: Request) => {
  const { user, error } = await requirePermission(req, 'run:prism');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, ScorecardRecordSchema);
  if ('error' in parsed) return parsed.error;
  const mayEdit = hasPermission(user.role, 'edit:projects');
  const scorecard = mayEdit ? parsed.data : ownScorecard(parsed.data, { ...user, mayEdit });
  return NextResponse.json(await dal.scorecards.create(scorecard), { status: 201 });
});
