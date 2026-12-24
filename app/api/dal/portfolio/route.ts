import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { PortfolioSchema } from '@/modules/portfolio/model/prism-portfolio';
import { baseVersion } from '@/app/api/dal/_base-version';
import { requirePermission } from '@/app/api/dal/_helpers';
import { readAnswer, routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  return readAnswer(dal, await dal.portfolio.get());
});

export const PUT = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'edit:portfolio-config');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, PortfolioSchema);
  if ('error' in body) return body.error;
  // A first save names no version, and is refused once any portfolio is stored.
  await dal.portfolio.upsert(body.data, baseVersion(req));
  return NextResponse.json({ ok: true });
});
