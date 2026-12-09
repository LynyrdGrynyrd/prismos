import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { getDb } from '@/db/client';
import { requireAuth, requirePermission } from '@/app/api/dal/_helpers';

function getDal() {
  const db = getDb();
  if (!db) return null;
  return createDrizzleDAL(db);
}

export async function GET(req: Request) {
  const user = await requireAuth(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const settings = await dal.portfolio.get();
  return NextResponse.json(settings);
}

export async function PUT(req: Request) {
  const { error } = await requirePermission(req, 'edit:portfolio-config');
  if (error) return error;
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await req.json();
  await dal.portfolio.upsert(body);
  return NextResponse.json({ ok: true });
}
