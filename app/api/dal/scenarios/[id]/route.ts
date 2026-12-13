import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { parseBody } from '@/composition/data/api/parse-body';
import { ScenarioSchema } from '@/modules/scenarios/model/scenario';
import { getDb } from '@/db/client';
import { requirePermission } from '@/app/api/dal/_helpers';

function getDal() {
  const db = getDb();
  if (!db) return null;
  return createDrizzleDAL(db);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const body = await parseBody(req, ScenarioSchema);
  if ('error' in body) return body.error;
  // The record keeps the id in its URL: the adapters would disagree on a changed one.
  if (body.data.id !== id) return NextResponse.json({ error: 'The record id does not match the URL' }, { status: 400 });
  await dal.scenarios.update(id, body.data);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  await dal.scenarios.delete(id);
  return NextResponse.json({ ok: true });
}
