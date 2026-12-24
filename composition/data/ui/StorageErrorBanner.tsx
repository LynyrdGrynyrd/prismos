'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import {
  getPageOutdated,
  getStorageCleared,
  getStorageFailures,
  resetStoredData,
  subscribeStorageFailures,
  type StorageFailure,
} from '@/composition/data/dal-client';
import { replaceAll } from '@/composition/data/replace-all';
import { SHARED_DATA_LABELS } from '@/composition/data/shared-data';
import { storeSnapshot } from '@/composition/data/store-snapshot';
import { getUnreadRecords, subscribeUnreadRecords, type UnreadRecords } from '@/composition/data/unread-records';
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
const NO_UNREAD: readonly UnreadRecords[] = [];

function download(key: string, raw: string): void {
  downloadFile(`${key}-raw.txt`, new Blob([raw], { type: 'text/plain' }));
}

/**
 * Shown on every page while a stored key cannot be read. Saving that key is blocked (dal-client)
 * until the user resets it; "Download raw data" saves the unread value first. Also shown once the
 * browser's saved data was cleared under the page, which then holds the only copy, on a page of an
 * older build than the one that saved the data, and in DB mode while the server cannot read a record.
 */
export function StorageErrorBanner() {
  const failures = useSyncExternalStore(subscribeStorageFailures, getStorageFailures, () => NO_FAILURES);
  const cleared = useSyncExternalStore(subscribeStorageFailures, getStorageCleared, () => false);
  const outdated = useSyncExternalStore(subscribeStorageFailures, getPageOutdated, () => false);
  const unread = useSyncExternalStore(subscribeUnreadRecords, getUnreadRecords, () => NO_UNREAD);
  if (cleared) return <StorageClearedAlert />;
  if (outdated) return <PageOutdatedAlert />;
  return (
    <>
      {failures.map((failure) => <StorageFailureAlert key={failure.key} failure={failure} />)}
      {unread.length > 0 && <UnreadRecordsAlert records={unread} />}
    </>
  );
}

/** DB mode: the server left out records it could not read. The other records are saved one by one, so changes to them are. */
function UnreadRecordsAlert({ records }: { records: readonly UnreadRecords[] }) {
  return (
    <Alert variant="destructive" className="mb-4 print:hidden">
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      <AlertDescription>
        {records.map(({ kind, unread, total }) => `${unread} of ${total} saved ${SHARED_DATA_LABELS[kind]}`).join(' and ')} could not be read. The
        server&rsquo;s log names what is wrong.
      </AlertDescription>
    </Alert>
  );
}

function PageOutdatedAlert() {
  return (
    <Alert variant="destructive" className="mb-4 print:hidden">
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>A newer version of PrismOS has saved your data, so changes on this page are not saved.</span>
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function StorageClearedAlert() {
  const [exported, setExported] = useState(false);
  // Until then, leaving the page loses the only copy.
  useEffect(() => {
    if (exported) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [exported]);

  async function saveAgain(): Promise<void> {
    try {
      // Whatever another tab has stored since stays under Previous Data.
      await replaceAll(storeSnapshot(), { replacedBy: 'an open page’s data' });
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
          <Button size="sm" variant="outline" onClick={() => void exportPortfolio().then((done) => done && setExported(true))}>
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

function StorageFailureAlert({ failure: { key: storageKey, raw, unread, kept } }: { failure: StorageFailure }) {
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
        <span>
          {unread === null
            ? `Saved ${label} could not be read, so changes to them are not saved.`
            : `${unread} of ${unread + kept} saved ${label} could not be read, so no change to ${label} is saved.`}
        </span>
        <span className="ml-auto flex flex-wrap gap-2">
          {/* Named after the data: with two keys unreadable, two banners show. */}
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
                <AlertDialogTitle>{kept === 0 ? `Delete the saved ${label}?` : `Delete the ${label} that could not be read?`}</AlertDialogTitle>
                <AlertDialogDescription>
                  {kept === 0
                    ? `The unread data is deleted and ${label} start empty.`
                    : `${unread === null ? 'The unread data is' : `${unread} unread ${unread === 1 ? 'record is' : 'records are'}`} deleted. The ${kept} that could be read ${kept === 1 ? 'stays' : 'stay'}.`}{' '}
                  Download the data first to keep a copy.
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
