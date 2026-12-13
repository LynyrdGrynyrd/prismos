import { NextResponse } from 'next/server';
import { parseBody } from '@/composition/data/api/parse-body';
import { requirePermission } from '@/app/api/dal/_helpers';
import { ObjectiveSchema } from '@/modules/strategy/model';
import { routeDal } from '@/app/api/dal/_route-dal';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const objective = await dal.objectives.get(id);
  if (!objective) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(objective);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requirePermission(req, 'edit:portfolio-config');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, ObjectiveSchema);
  if ('error' in parsed) return parsed.error;
  const { id } = await params;
  // The record keeps the id in its URL: the adapters would disagree on a changed one.
  if (parsed.data.id !== id) return NextResponse.json({ error: 'The record id does not match the URL' }, { status: 400 });
  await dal.objectives.update(id, parsed.data);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requirePermission(req, 'edit:portfolio-config');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  await dal.objectives.delete(id);
  return NextResponse.json({ ok: true });
}
