/**
 * Client-side DAL factory.
 *
 * Returns the API-proxy DAL when isAuthEnabled() (DB mode),
 * otherwise returns the localStorage DAL.
 *
 * Must only be called in browser context. Server code should use
 * createDrizzleDAL() from dal-server.ts directly.
 */

import type { DataAccessLayer } from './dal';
import { createApiDAL } from './dal-api';
import { localStorageDAL } from './dal-client';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

/** One for the page: it holds the version of every record read, which Try again must not forget. */
let apiDAL: DataAccessLayer | undefined;

export function createDAL(): DataAccessLayer {
  if (typeof window === 'undefined') {
    throw new Error('createDAL() is client-only. Use createDrizzleDAL() on the server.');
  }

  if (isAuthEnabled()) {
    return (apiDAL ??= createApiDAL());
  }

  return localStorageDAL;
}
