import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { IDEA_BODY_LIMIT } from '@/composition/data/api/read-body';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import { baseVersion, missingBase } from '@/app/api/dal/_base-version';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';

export const PATCH = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'manage:ideas');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const body = await parseBody(req, IdeaModelSchema, IDEA_BODY_LIMIT);
  if ('error' in body) return body.error;
  // The record keeps the id in its URL: the adapters would disagree on a changed one.
  if (body.data.id !== id) return NextResponse.json({ error: 'The record id does not match the URL' }, { status: 400 });
  const base = baseVersion(req);
  if (base === null) return missingBase(await dal.ideas.get(id));
  await dal.ideas.update(id, body.data, base);
  return NextResponse.json({ ok: true });
});

export const DELETE = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'manage:ideas');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  await dal.ideas.delete(id);
  return NextResponse.json({ ok: true });
});
