'use client';

/**
 * DAL singleton for client-side Zustand slices.
 * Server-side code (API routes) must use createDrizzleDAL() directly.
 */

import type { DataAccessLayer } from '@/composition/data/dal';

/** What the DAL throws when it refuses a read or a write; slices import them from here (ADR 0001). */
export { DalHttpError, OutdatedPageError, StorageClearedError, StorageFullError } from '@/composition/data/dal-http-error';

let _dal: DataAccessLayer | null = null;

export function getDAL(): DataAccessLayer {
  if (!_dal) throw new Error('DAL not initialized. Call setDAL() in StoreProvider first.');
  return _dal;
}

/**
 * Returns the DAL if initialized, null otherwise.
 * Use this for fire-and-forget persistence calls in slice mutations
 * that should silently skip when DAL isn't ready (e.g., during tests).
 */
export function tryGetDAL(): DataAccessLayer | null {
  return _dal;
}

export function setDAL(dal: DataAccessLayer): void {
  _dal = dal;
}

export function resetDALForTests(): void {
  _dal = null;
}
