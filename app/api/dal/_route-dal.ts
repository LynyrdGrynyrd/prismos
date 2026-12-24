import { NextResponse } from 'next/server';
import { UNREAD_HEADER } from '@/composition/data/api/base-version';
import { createDrizzleDAL, type ServerDAL } from '@/composition/data/dal-server';
import { getDb } from '@/db/client';

/** The server DAL the DAL routes use, or null when no database is configured (they answer 503). */
export function routeDal() {
  const db = getDb();
  return db ? createDrizzleDAL(db) : null;
}

/** What a request read, saying in a header how many stored records it leaves out: a short answer must not pass for all there is. */
export function readAnswer(dal: ServerDAL, records: unknown): NextResponse {
  return NextResponse.json(records, { headers: { [UNREAD_HEADER]: String(dal.unreadRecords()) } });
}
