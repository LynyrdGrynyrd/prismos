'use client';

import { getDAL } from '@/composition/store/dal-provider';
import { BROWSER_DATA_KEYS } from '@/platform/storage/client-storage';
import { ReplaceAllSnapshotSchema, type ReplaceAllSnapshotInput } from './replace-all-snapshot';

export type ReplaceAllOptions = { forgetBrowserData?: boolean };

/**
 * The one way to replace all shared data: Import JSON, Import CSV, Load Demo, Start Fresh and
 * Clear All. The snapshot is parsed first, so a bad one changes nothing; the DAL then writes it
 * all or nothing (localStorage restores its copies, DB mode runs one transaction).
 * `forgetBrowserData` also removes the reviewer name and analytics kept in this browser.
 */
export async function replaceAll(snapshot: ReplaceAllSnapshotInput, options: ReplaceAllOptions = {}): Promise<void> {
  await getDAL().replaceAll(ReplaceAllSnapshotSchema.parse(snapshot));
  if (options.forgetBrowserData) {
    for (const key of BROWSER_DATA_KEYS) window.localStorage.removeItem(key);
  }
}
