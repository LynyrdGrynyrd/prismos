'use client';

import { useRef, useSyncExternalStore } from 'react';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { getStorageCleared, getStorageFailures, resetStoredData, subscribeStorageFailures } from '@/composition/data/dal-client';
import { replaceAll } from '@/composition/data/replace-all';
import { SHARED_DATA_LABELS } from '@/composition/data/shared-data';
import { storeSnapshot } from '@/composition/data/store-snapshot';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';
import { focusPageHeading } from '@/shared/lib/focus';
import { downloadFile } from '@/shared/lib/download-file';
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
import { exportPortfolio } from './export-portfolio';

const LABELS = new Map<string, string>(
  (Object.keys(STORAGE_KEYS) as (keyof typeof STORAGE_KEYS)[]).map((kind) => [STORAGE_KEYS[kind], SHARED_DATA_LABELS[kind]]),
);

const NO_FAILURES: ReturnType<typeof getStorageFailures> = [];

function download(key: string, raw: string): void {
  downloadFile(`${key}-raw.txt`, new Blob([raw], { type: 'text/plain' }));
}

/**
 * Shown on every page while a stored key cannot be read. Saving that key is blocked (dal-client)
 * until the user resets it; "Download raw data" saves the unread value first. Also shown once the
 * browser's saved data was cleared under the page, which then holds the only copy.
 */
export function StorageErrorBanner() {
  const failures = useSyncExternalStore(subscribeStorageFailures, getStorageFailures, () => NO_FAILURES);
  const cleared = useSyncExternalStore(subscribeStorageFailures, getStorageCleared, () => false);
  if (cleared) return <StorageClearedAlert />;
  return failures.map(({ key, raw }) => <StorageFailureAlert key={key} storageKey={key} raw={raw} />);
}

function StorageClearedAlert() {
  async function saveAgain(): Promise<void> {
    try {
      await replaceAll(storeSnapshot());
    } catch (error) {
      console.error('[StorageErrorBanner] The page data could not be saved again.', error);
      toast.error("This page's data could not be saved. Export JSON to keep it.");
      return;
    }
    await reloadSharedData();
    toast.success("This page's data is saved again");
    focusPageHeading();
  }

  return (
    <Alert variant="destructive" className="mb-4 print:hidden">
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>This browser&rsquo;s saved data was cleared while this page was open. The page still shows it, but changes are not saved.</span>
        <span className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => void exportPortfolio()}>
            Export JSON
          </Button>
          <Button size="sm" variant="outline" onClick={() => void saveAgain()}>
            Save this page&rsquo;s data again
          </Button>
        </span>
      </AlertDescription>
    </Alert>
  );
}

function StorageFailureAlert({ storageKey, raw }: { storageKey: string; raw: string }) {
  const label = LABELS.get(storageKey) ?? storageKey;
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
                  variant="destructive"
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
