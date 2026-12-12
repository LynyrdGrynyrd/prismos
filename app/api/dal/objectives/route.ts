import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { getDb } from '@/db/client';
import { requireAuth, requirePermission } from '@/app/api/dal/_helpers';
import { ObjectiveSchema } from '@/modules/strategy/model';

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
  return NextResponse.json(await dal.objectives.list());
}

export async function POST(req: Request) {
  const { error } = await requirePermission(req, 'edit:portfolio-config');
  if (error) return error;
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = ObjectiveSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid objective' }, { status: 400 });
  return NextResponse.json(await dal.objectives.create(parsed.data), { status: 201 });
}
