import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseRecord, readJson } from '@/composition/data/api/parse-body';
import { withSigners } from '@/composition/data/api/sign-offs';
import { GateReviewRecordSchema } from '@/modules/gates/model';
import { PrismProjectSchema } from '@/modules/projects/model';
import * as z from '@/shared/lib/zod';
import { baseVersion, missingBase } from '@/app/api/dal/_base-version';
import { requirePermission } from '@/app/api/dal/_helpers';
import { readAnswer, routeDal } from '@/app/api/dal/_route-dal';

export const GET = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get('projectId');
  const reviews = projectId
    ? await dal.gateReviews.listByProject(projectId)
    : await dal.gateReviews.list();
  return readAnswer(dal, reviews);
});

/** A decision with the project it moved, stored together. */
const GateDecisionSchema = z.object({ review: GateReviewRecordSchema, project: PrismProjectSchema });

/**
 * Records a gate decision: `{ review, project }`, with the version of the project it was made from
 * in the base-version header, stores both or neither. A review on its own is stored as it is, for
 * the copy of a browser's data. Either way the signed-in user is who recorded it.
 */
export const POST = answer(async (req: Request) => {
  const { user, error } = await requirePermission(req, 'edit:projects');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await readJson(req);
  if ('error' in body) return body.error;
  const recordedBy = user.name;
  if (typeof body.json === 'object' && body.json !== null && 'undo' in body.json) {
    const undo = parseRecord(body.json, z.object({ undo: z.string().min(1), project: PrismProjectSchema }));
    if ('error' in undo) return undo.error;
    const { project } = undo.data;
    const base = baseVersion(req);
    if (base === null) return missingBase(await dal.projects.get(project.id));
    await dal.gateReviews.undo(undo.data.undo, project, base);
    return NextResponse.json({ ok: true });
  }

  if (typeof body.json === 'object' && body.json !== null && 'review' in body.json) {
    const decision = parseRecord(body.json, GateDecisionSchema);
    if ('error' in decision) return decision.error;
    const { project } = decision.data;
    const review = { ...decision.data.review, attendees: withSigners(decision.data.review.attendees, [], recordedBy), recordedBy };
    if (review.projectId !== project.id) return NextResponse.json({ error: 'The review is of another project' }, { status: 400 });
    const base = baseVersion(req);
    if (base === null) return missingBase(await dal.projects.get(project.id));
    await dal.gateReviews.record(review, project, base);
    return NextResponse.json(review, { status: 201 });
  }

  const review = parseRecord(body.json, GateReviewRecordSchema);
  if ('error' in review) return review.error;
  return NextResponse.json(await dal.gateReviews.create({ ...review.data, attendees: withSigners(review.data.attendees, [], recordedBy), recordedBy }), { status: 201 });
});
