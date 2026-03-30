import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/lib/dal-server';
import { getDb } from '@/db/client';
import { requireAuth } from '@/app/api/dal/_helpers';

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
  const { searchParams } = new URL(req.url);
  const key = searchParams.get('key');
  if (!key) return NextResponse.json({ error: 'Missing key param' }, { status: 400 });
  const value = await dal.settings.get(key);
  return NextResponse.json(value);
}

export async function PUT(req: Request) {
  const user = await requireAuth(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await req.json() as { key: string; value: unknown };
  await dal.settings.set(body.key, body.value);
  return NextResponse.json({ ok: true });
}
