import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { parseBody } from '@/composition/data/api/parse-body';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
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
  const ideas = await dal.ideas.list();
  return NextResponse.json(ideas);
}

export async function POST(req: Request) {
  const { error } = await requirePermission(req, 'submit:ideas');
  if (error) return error;
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, IdeaModelSchema);
  if ('error' in body) return body.error;
  const idea = await dal.ideas.create(body.data);
  return NextResponse.json(idea, { status: 201 });
}
