import { NextResponse } from 'next/server';
import { parseBody } from '@/composition/data/api/parse-body';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';

export async function GET(req: Request) {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const ideas = await dal.ideas.list();
  return NextResponse.json(ideas);
}

export async function POST(req: Request) {
  const { error } = await requirePermission(req, 'submit:ideas');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const body = await parseBody(req, IdeaModelSchema);
  if ('error' in body) return body.error;
  const idea = await dal.ideas.create(body.data);
  return NextResponse.json(idea, { status: 201 });
}
