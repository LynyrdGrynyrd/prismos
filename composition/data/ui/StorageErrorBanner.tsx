'use client';

import { useSyncExternalStore } from 'react';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { getStorageFailures, resetStoredData, subscribeStorageFailures } from '@/composition/data/dal-client';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';

// Every shared key needs its name here: `satisfies` fails the typecheck when one is missing.
const LABELS: Record<string, string> = {
  [STORAGE_KEYS.projects]: 'projects',
  [STORAGE_KEYS.ideas]: 'ideas',
  [STORAGE_KEYS.portfolio]: 'portfolio details',
  [STORAGE_KEYS.portfolioSettings]: 'portfolio settings',
  [STORAGE_KEYS.gateReviews]: 'gate reviews',
  [STORAGE_KEYS.scenarios]: 'scenarios',
  [STORAGE_KEYS.postLaunchReviews]: 'post-launch reviews',
  [STORAGE_KEYS.objectives]: 'objectives',
  [STORAGE_KEYS.scorecards]: 'scorecards',
} satisfies Record<(typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS], string>;

const NO_FAILURES: ReturnType<typeof getStorageFailures> = [];

/**
 * Shown on every page while a stored key cannot be read. Saving that key is blocked (dal-client)
 * until the user resets it; "Download raw data" saves the unread value first.
 */
export function StorageErrorBanner() {
  const failures = useSyncExternalStore(subscribeStorageFailures, getStorageFailures, () => NO_FAILURES);

  function download(key: string, raw: string): void {
    const url = URL.createObjectURL(new Blob([raw], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${key}-raw.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function reset(key: string): Promise<void> {
    resetStoredData(key);
    await reloadSharedData();
    toast.success(`Saved ${LABELS[key] ?? key} reset`);
  }

  return failures.map(({ key, raw }) => (
    <Alert key={key} variant="destructive" className="mb-4 print:hidden">
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>Saved {LABELS[key] ?? key} could not be read, so changes to them are not saved.</span>
        <span className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => download(key, raw)}>
            Download raw data
          </Button>
          <Button size="sm" variant="outline" onClick={() => void reset(key)}>
            Reset this data
          </Button>
        </span>
      </AlertDescription>
    </Alert>
  ));
}
