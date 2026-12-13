import { NextResponse } from 'next/server';
import { parseBody } from '@/composition/data/api/parse-body';
import { PortfolioSchema } from '@/modules/portfolio/model/prism-portfolio';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';

export async function GET(req: Request) {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const settings = await dal.portfolio.get();
  return NextResponse.json(settings);
}

export async function PUT(req: Request) {
  const { error } = await requirePermission(req, 'edit:portfolio-config');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, PortfolioSchema);
  if ('error' in body) return body.error;
  await dal.portfolio.upsert(body.data);
  return NextResponse.json({ ok: true });
}
