'use client';

/**
 * DAL singleton for client-side Zustand slices.
 * Server-side code (API routes) must use createDrizzleDAL() directly.
 */

import type { DataAccessLayer } from '@/composition/data/dal';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

let _dal: DataAccessLayer | null = null;
let _initialized = false;

export function getDAL(): DataAccessLayer {
  if (!_dal) throw new Error('DAL not initialized. Call initDAL() in StoreProvider first.');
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
  _initialized = true;
}

export function isDALInitialized(): boolean {
  return _initialized;
}

export function isDbModeEnabled(): boolean {
  return isAuthEnabled();
}

export function resetDALForTests(): void {
  _dal = null;
  _initialized = false;
}
