import { auth } from '@/platform/auth/auth';
import { AUTH_BODY_LIMIT, readBody } from '@/composition/data/api/read-body';
import { toNextJsHandler } from 'better-auth/next-js';
import { NextResponse } from 'next/server';

const handler = auth
  ? toNextJsHandler(auth)
  : {
      GET: () => NextResponse.json({ error: 'Auth not configured' }, { status: 503 }),
      POST: () => NextResponse.json({ error: 'Auth not configured' }, { status: 503 }),
    };

export const { GET } = handler;

/** Better Auth reads a body whole, whoever sends it, so its size is checked first. */
export async function POST(req: Request): Promise<Response> {
  const body = await readBody(req, AUTH_BODY_LIMIT);
  if ('error' in body) return body.error;
  return handler.POST(new Request(req.url, { method: 'POST', headers: req.headers, ...(body.bytes.length > 0 ? { body: body.bytes } : {}) }));
}
