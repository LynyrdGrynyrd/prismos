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
  const projectId = searchParams.get('projectId');
  if (!projectId) return NextResponse.json({ error: 'Missing projectId param' }, { status: 400 });
  const reviews = await dal.postLaunchReviews.listByProject(projectId);
  return NextResponse.json(reviews);
}

export async function POST(req: Request) {
  const user = await requireAuth(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await req.json();
  const review = await dal.postLaunchReviews.create(body);
  return NextResponse.json(review, { status: 201 });
}
