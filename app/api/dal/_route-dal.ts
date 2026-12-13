import { createDrizzleDAL } from '@/composition/data/dal-server';
import { getDb } from '@/db/client';

/** The server DAL the DAL routes use, or null when no database is configured (they answer 503). */
export function routeDal() {
  const db = getDb();
  return db ? createDrizzleDAL(db) : null;
}
