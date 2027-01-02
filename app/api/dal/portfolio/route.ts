import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { REPLACE_ALL_BODY_LIMIT } from '@/composition/data/api/read-body';
import * as z from '@/shared/lib/zod';
import { PortfolioSchema, SnapshotChangeSchema } from '@/modules/portfolio/model';
import { baseVersion } from '@/app/api/dal/_base-version';
import { requirePermission } from '@/app/api/dal/_helpers';
import { readAnswer, routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const params = new URL(req.url).searchParams;
  const id = params.get('snapshot');
  if (id !== null) return readAnswer(dal, await dal.portfolio.snapshot(id));
  return readAnswer(dal, params.has('index') ? await dal.portfolio.overview() : await dal.portfolio.get());
});

const HistoryWrite = z.object({ portfolio: PortfolioSchema.omit({ snapshots: true }), change: SnapshotChangeSchema });

export const PUT = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'edit:portfolio-config');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const params = new URL(req.url).searchParams;
  if (params.has('history')) {
    const result = await parseBody(req, HistoryWrite);
    if ('error' in result) return result.error;
    await dal.portfolio.upsert(result.data.portfolio, baseVersion(req), result.data.change);
    return NextResponse.json({ ok: true });
  }
  // A browser's first copy includes its entire history, just like a JSON restore.
  if (params.has('first-copy')) {
    const body = await parseBody(req, PortfolioSchema, REPLACE_ALL_BODY_LIMIT);
    if ('error' in body) return body.error;
    await dal.portfolio.createFromBrowser(body.data);
    return NextResponse.json({ ok: true });
  }
  const body = await parseBody(req, PortfolioSchema);
  if ('error' in body) return body.error;
  // A first save names no version, and is refused once any portfolio is stored.
  await dal.portfolio.upsert(body.data, baseVersion(req));
  return NextResponse.json({ ok: true });
});
