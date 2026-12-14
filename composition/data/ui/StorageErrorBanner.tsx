'use client';

import { useRef, useSyncExternalStore } from 'react';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { getStorageFailures, resetStoredData, subscribeStorageFailures } from '@/composition/data/dal-client';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';
import { focusPageHeading } from '@/shared/lib/focus';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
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

function download(key: string, raw: string): void {
  const url = URL.createObjectURL(new Blob([raw], { type: 'text/plain' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${key}-raw.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Shown on every page while a stored key cannot be read. Saving that key is blocked (dal-client)
 * until the user resets it; "Download raw data" saves the unread value first.
 */
export function StorageErrorBanner() {
  const failures = useSyncExternalStore(subscribeStorageFailures, getStorageFailures, () => NO_FAILURES);
  return failures.map(({ key, raw }) => <StorageFailureAlert key={key} storageKey={key} raw={raw} />);
}

function StorageFailureAlert({ storageKey, raw }: { storageKey: string; raw: string }) {
  const label = LABELS[storageKey] ?? storageKey;
  const confirmed = useRef(false);

  async function reset(): Promise<void> {
    resetStoredData(storageKey);
    await reloadSharedData();
    toast.success(`Saved ${label} reset`);
    // The banner and its button go: focus what stays.
    focusPageHeading();
  }

  return (
    <Alert variant="destructive" className="mb-4 print:hidden">
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>Saved {label} could not be read, so changes to them are not saved.</span>
        <span className="ml-auto flex flex-wrap gap-2">
          {/* Named after the data: with two keys unreadable, two banners show (C-34). */}
          <Button size="sm" variant="outline" onClick={() => download(storageKey, raw)}>
            Download raw {label} data
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline">
                Reset {label}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent
              onCloseAutoFocus={(event) => {
                // Reset once the dialog has closed; its trigger then unmounts with the banner.
                if (!confirmed.current) return;
                event.preventDefault();
                void reset();
              }}
            >
              <AlertDialogHeader>
                <AlertDialogTitle>Delete the saved {label}?</AlertDialogTitle>
                <AlertDialogDescription>
                  The unread data is deleted and {label} start empty. Download it first to keep a copy.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <Button variant="outline" onClick={() => download(storageKey, raw)}>
                  Download raw data
                </Button>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => {
                    confirmed.current = true;
                  }}
                >
                  Delete and reset
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </span>
      </AlertDescription>
    </Alert>
  );
}
