/**
 * Client-side DAL factory.
 *
 * Returns the API-proxy DAL when NEXT_PUBLIC_AUTH_ENABLED is set (DB mode),
 * otherwise returns the localStorage DAL.
 *
 * Must only be called in browser context. Server code should use
 * createDrizzleDAL() from dal-server.ts directly.
 */

import type { DataAccessLayer } from './dal';
import { createApiDAL } from './dal-api';
import { localStorageDAL } from './dal-client';

export function createDAL(): DataAccessLayer {
  if (typeof window === 'undefined') {
    throw new Error('createDAL() is client-only. Use createDrizzleDAL() on the server.');
  }

  if (process.env.NEXT_PUBLIC_AUTH_ENABLED) {
    return createApiDAL();
  }

  return localStorageDAL as unknown as DataAccessLayer;
}
