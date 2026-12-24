import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { PrismProjectSchema } from '@/modules/projects/model';
import { baseVersion, missingBase } from '@/app/api/dal/_base-version';
import { requirePermission } from '@/app/api/dal/_helpers';
import { hasPermission } from '@/platform/auth/permissions';
import { routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const project = await dal.projects.get(id);
  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(project);
});

export const PATCH = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, error } = await requirePermission(req, 'view:all');
  if (error) return error;
  // A director changes anything; an evaluator saves their own PRISM scores, which live on the project (D-01).
  const canEdit = hasPermission(user.role, 'edit:projects');
  if (!canEdit && !hasPermission(user.role, 'run:prism')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const body = await parseBody(req, PrismProjectSchema);
  if ('error' in body) return body.error;
  // The record keeps the id in its URL: the adapters would disagree on a changed one.
  if (body.data.id !== id) return NextResponse.json({ error: 'The record id does not match the URL' }, { status: 400 });

  // A save made from an older copy would overwrite someone else's change (D-05), so it says which copy it was made from.
  const base = baseVersion(req);
  if (base === null) return missingBase(await dal.projects.get(id));
  await dal.projects.save(id, body.data, base, { ...user, mayEdit: canEdit });
  return NextResponse.json({ ok: true });
});

export const DELETE = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  await dal.projects.delete(id);
  return NextResponse.json({ ok: true });
});
