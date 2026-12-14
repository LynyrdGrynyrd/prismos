import { isDeepStrictEqual } from 'node:util';
import { NextResponse } from 'next/server';
import { BASE_VERSION_HEADER } from '@/composition/data/api/base-version';
import { parseBody } from '@/composition/data/api/parse-body';
import { PrismProjectSchema } from '@/modules/projects/model';
import { requirePermission } from '@/app/api/dal/_helpers';
import { hasPermission } from '@/platform/auth/permissions';
import { routeDal } from '@/app/api/dal/_route-dal';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const project = await dal.projects.get(id);
  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(project);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requirePermission(req, 'view:all');
  if (error) return error;
  // A director changes anything; an evaluator saves PRISM scores, which live on the project (D-01).
  const canEdit = hasPermission(user.role, 'edit:projects');
  if (!canEdit && !hasPermission(user.role, 'run:prism')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const body = await parseBody(req, PrismProjectSchema);
  if ('error' in body) return body.error;
  // The record keeps the id in its URL: the adapters would disagree on a changed one.
  if (body.data.id !== id) return NextResponse.json({ error: 'The record id does not match the URL' }, { status: 400 });

  const stored = await dal.projects.get(id);
  // A save made from an older copy would overwrite someone else's change (D-05).
  const base = req.headers.get(BASE_VERSION_HEADER);
  if (stored && base !== null && stored.updatedAt !== base) {
    return NextResponse.json({ error: 'The project changed since it was loaded', current: stored }, { status: 409 });
  }
  if (!canEdit) {
    const scoresOnly = stored && isDeepStrictEqual({ ...stored, prismEvaluations: body.data.prismEvaluations, updatedAt: body.data.updatedAt }, body.data);
    if (!scoresOnly) return NextResponse.json({ error: 'Your role saves PRISM scores only' }, { status: 403 });
  }
  await dal.projects.update(id, body.data);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  await dal.projects.delete(id);
  return NextResponse.json({ ok: true });
}
