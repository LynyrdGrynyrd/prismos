import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/composition/data/dal-server';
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
  const body = await req.json();
  await dal.postLaunchReviews.update(id, body);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  await dal.postLaunchReviews.delete(id);
  return NextResponse.json({ ok: true });
}
