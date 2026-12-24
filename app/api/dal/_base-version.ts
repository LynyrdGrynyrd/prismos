import { NextResponse } from 'next/server';
import { BASE_VERSION_HEADER } from '@/composition/data/api/base-version';
import type { PrismProject } from '@/modules/projects/model';

/** The version of the stored project a save says it was made from; null when it names none. */
export function baseVersion(req: Request): string | null {
  const sent = req.headers.get(BASE_VERSION_HEADER);
  return sent !== null && !Number.isNaN(Date.parse(sent)) ? sent : null;
}

/** The answer to a project save that names no version: it could overwrite any change. */
export function missingBase(stored: PrismProject | null): NextResponse {
  if (!stored) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ error: `Send the project's updatedAt in ${BASE_VERSION_HEADER}` }, { status: 428 });
}
