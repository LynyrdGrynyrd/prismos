'use client';

import { useSyncExternalStore } from 'react';
import { getStorageFailures, subscribeStorageFailures } from '@/composition/data/dal-client';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';
import { IdeasPageContent } from '@/modules/ideas/ui/IdeasPageContent';

const NO_FAILURES: ReturnType<typeof getStorageFailures> = [];

/**
 * The Ideas page, told whether the saved ideas could be read. Module UI cannot read the DAL's
 * failures, so the page passes them in (C-34).
 */
export function StoredIdeasPageContent() {
  const failures = useSyncExternalStore(subscribeStorageFailures, getStorageFailures, () => NO_FAILURES);
  return <IdeasPageContent ideasUnreadable={failures.some(({ key }) => key === STORAGE_KEYS.ideas)} />;
}
