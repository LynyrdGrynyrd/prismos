import { isDeepStrictEqual } from 'node:util';
import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import { withSigners } from '@/composition/data/api/sign-offs';
import { GateReviewRecordSchema, byRecorded } from '@/modules/gates/model/gate-review';
import { baseVersion, missingBase } from '@/app/api/dal/_base-version';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';

export const PATCH = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  const body = await parseBody(req, GateReviewRecordSchema);
  if ('error' in body) return body.error;
  // The record keeps the id in its URL: the adapters would disagree on a changed one.
  if (body.data.id !== id) return NextResponse.json({ error: 'The record id does not match the URL' }, { status: 400 });
  // A recorded decision stays as recorded: it is the evidence a later check of the estimates reads.
  // The store never sends a change to these (`markGateConditionMet`).
  const stored = await dal.gateReviews.get(id);
  if (!stored) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  // The browser that recorded the decision does not know the name the server gave it.
  const { recordedBy } = stored;
  const attendees = withSigners(body.data.attendees, stored.attendees, user.name, new Date().toISOString());
  const sent = { ...(recordedBy === undefined ? {} : { recordedBy }), ...body.data, attendees };
  if (RECORDED.some((key) => !isDeepStrictEqual(stored[key], sent[key]))) {
    return NextResponse.json({ error: 'A recorded decision stays as recorded', current: stored }, { status: 409 });
  }
  // A save made from an older copy would take back a colleague's sign-off or a condition marked met since.
  const base = baseVersion(req);
  if (base === null) return missingBase(stored);
  await dal.gateReviews.update(id, sent, base);
  return NextResponse.json({ ok: true });
});

/** What a gate decision records at the time: it never changes afterwards. */
const RECORDED = [
  'projectId', 'gateNumber', 'decision', 'rationale', 'reviewDate', 'decidedBy', 'recordedBy', 'resourcesCommitted',
  'committedFtes', 'committedBudget', 'before', 'after', 'snapshot', 'createdAt',
] as const;

export const DELETE = answer(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  // Undo takes back the latest decision; an earlier one is the record the later ones stand on.
  const review = await dal.gateReviews.get(id);
  const latest = review && (await dal.gateReviews.listByProject(review.projectId)).toSorted(byRecorded).at(-1);
  if (review && latest?.id !== id) return NextResponse.json({ error: 'Only the latest decision can be undone', current: review }, { status: 409 });
  await dal.gateReviews.delete(id);
  return NextResponse.json({ ok: true });
});
