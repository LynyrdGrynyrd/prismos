import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { parseBody } from '@/composition/data/api/parse-body';
import { PortfolioSchema } from '@/modules/portfolio/model/prism-portfolio';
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
  const body = await parseBody(req, PortfolioSchema);
  if ('error' in body) return body.error;
  await dal.portfolio.upsert(body.data);
  return NextResponse.json({ ok: true });
}
