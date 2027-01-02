import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { baseVersion, missingBase } from '@/app/api/dal/_base-version';
import { requirePermission } from '@/app/api/dal/_helpers';
import { hasPermission } from '@/platform/auth/permissions';
import { ScorecardRecordSchema } from '@/modules/strategy/model';
import { routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const scorecard = await dal.scorecards.get(id);
  if (!scorecard) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(scorecard);
});

/** A director changes any row; an evaluator their own. */
export const PATCH = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, error } = await requirePermission(req, 'run:prism');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, ScorecardRecordSchema);
  if ('error' in parsed) return parsed.error;
  const { id } = await params;
  // The record keeps the id in its URL: the adapters would disagree on a changed one.
  if (parsed.data.id !== id) return NextResponse.json({ error: 'The record id does not match the URL' }, { status: 400 });
  // A director's save replaces every row, so it says which copy it was made from.
  if (hasPermission(user.role, 'edit:projects')) {
    const base = baseVersion(req);
    if (base === null) return missingBase(await dal.scorecards.get(id));
    await dal.scorecards.update(id, parsed.data, base);
  } else {
    await dal.scorecards.saveOwn(id, parsed.data, { ...user, mayEdit: false });
  }
  return NextResponse.json({ ok: true });
});

export const DELETE = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  await dal.scorecards.delete(id);
  return NextResponse.json({ ok: true });
});
