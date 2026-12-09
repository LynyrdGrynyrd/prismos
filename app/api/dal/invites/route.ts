import { NextResponse } from 'next/server';
import { requireDirector } from '@/app/api/dal/_helpers';

export async function GET(req: Request) {
  const { error } = await requireDirector(req);
  if (error) return error;
  // TODO: implement invite listing
  return NextResponse.json([]);
}

export async function POST(req: Request) {
  const { error } = await requireDirector(req);
  if (error) return error;
  // TODO: implement invite creation
  return NextResponse.json({ error: 'Not implemented' }, { status: 501 });
}
