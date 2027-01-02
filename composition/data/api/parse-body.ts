import { NextResponse } from 'next/server';
import type * as z from '@/shared/lib/zod';
import { RECORD_BODY_LIMIT, readBody } from './read-body';

/** A write route's JSON body, not yet parsed with a schema; a 413 when it is too large, a 400 when it is not JSON. */
export async function readJson(req: Request, limit = RECORD_BODY_LIMIT): Promise<{ json: unknown } | { error: NextResponse }> {
  const mediaType = req.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
  if (mediaType !== 'application/json') {
    return { error: NextResponse.json({ error: 'Expected Content-Type: application/json.' }, { status: 415 }) };
  }
  const body = await readBody(req, limit);
  if ('error' in body) return body;
  try {
    return { json: JSON.parse(new TextDecoder().decode(body.bytes)) };
  } catch {
    return { error: NextResponse.json({ error: 'The request body is not JSON.' }, { status: 400 }) };
  }
}

/** A record its schema accepts, or a 400 naming the failing fields, never their values. */
export function parseRecord<T>(json: unknown, schema: z.ZodType<T>): { data: T } | { error: NextResponse } {
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      error: NextResponse.json(
        { error: 'The request body is not a valid record.', paths: parsed.error.issues.map((issue) => issue.path.map(String).join('.')) },
        { status: 400 },
      ),
    };
  }
  return { data: parsed.data };
}

/** Reads a DAL write route's JSON body and parses it with the record's schema. */
export async function parseBody<T>(req: Request, schema: z.ZodType<T>, limit?: number): Promise<{ data: T } | { error: NextResponse }> {
  const body = await readJson(req, limit);
  return 'error' in body ? body : parseRecord(body.json, schema);
}
