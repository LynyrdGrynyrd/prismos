import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { baseVersion, missingBase } from '@/app/api/dal/_base-version';
import { requirePermission } from '@/app/api/dal/_helpers';
import { ObjectiveSchema } from '@/modules/strategy/model';
import { routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const objective = await dal.objectives.get(id);
  if (!objective) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(objective);
});

export const PATCH = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'edit:portfolio-config');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, ObjectiveSchema);
  if ('error' in parsed) return parsed.error;
  const { id } = await params;
  // The record keeps the id in its URL: the adapters would disagree on a changed one.
  if (parsed.data.id !== id) return NextResponse.json({ error: 'The record id does not match the URL' }, { status: 400 });
  const base = baseVersion(req);
  if (base === null) return missingBase(await dal.objectives.get(id));
  await dal.objectives.update(id, parsed.data, base);
  return NextResponse.json({ ok: true });
});

export const DELETE = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'edit:portfolio-config');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  await dal.objectives.delete(id);
  return NextResponse.json({ ok: true });
});
