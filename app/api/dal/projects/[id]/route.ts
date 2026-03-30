import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/lib/dal-server';
import { getDb } from '@/db/client';
import { requireAuth } from '@/app/api/dal/_helpers';

function getDal() {
  const db = getDb();
  if (!db) return null;
  return createDrizzleDAL(db);
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const project = await dal.projects.get(id);
  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(project);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const body = await req.json();
  await dal.projects.update(id, body);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  await dal.projects.delete(id);
  return NextResponse.json({ ok: true });
}
