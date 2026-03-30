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
  const scenarios = await dal.scenarios.list();
  return NextResponse.json(scenarios);
}

export async function POST(req: Request) {
  const user = await requireAuth(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await req.json();
  const scenario = await dal.scenarios.create(body);
  return NextResponse.json(scenario, { status: 201 });
}
