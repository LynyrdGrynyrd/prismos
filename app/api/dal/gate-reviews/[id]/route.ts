import { isDeepStrictEqual } from 'node:util';
import { NextResponse } from 'next/server';
import { parseBody } from '@/composition/data/api/parse-body';
import { GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const body = await parseBody(req, GateReviewRecordSchema);
  if ('error' in body) return body.error;
  // The record keeps the id in its URL: the adapters would disagree on a changed one.
  if (body.data.id !== id) return NextResponse.json({ error: 'The record id does not match the URL' }, { status: 400 });
  // A recorded decision stays as recorded: it is the evidence a later check of the estimates
  // reads (handoff block 5). The store never sends a change to these (`updateGateReview`).
  const stored = await dal.gateReviews.get(id);
  if (stored && RECORDED.some((key) => !isDeepStrictEqual(stored[key], body.data[key]))) {
    return NextResponse.json({ error: 'A recorded decision stays as recorded', current: stored }, { status: 409 });
  }
  await dal.gateReviews.update(id, body.data);
  return NextResponse.json({ ok: true });
}

/** What a gate decision records at the time: it never changes afterwards. */
const RECORDED = ['projectId', 'gateNumber', 'decision', 'reviewDate', 'before', 'after', 'snapshot', 'createdAt'] as const;

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  await dal.gateReviews.delete(id);
  return NextResponse.json({ ok: true });
}
