import { NextResponse } from 'next/server';
import { BASE_VERSION_HEADER } from '@/composition/data/api/base-version';

/** The version of the stored record a save says it was made from; null when it names none. */
export function baseVersion(req: Request): string | null {
  const sent = req.headers.get(BASE_VERSION_HEADER);
  return sent !== null && !Number.isNaN(Date.parse(sent)) ? sent : null;
}

/** The answer to a save that names no version: it could overwrite any change. */
export function missingBase(stored: object | null): NextResponse {
  if (!stored) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ error: `Send the record's updatedAt in ${BASE_VERSION_HEADER}` }, { status: 428 });
}
