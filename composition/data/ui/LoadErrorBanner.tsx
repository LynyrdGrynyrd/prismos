'use client';

import { useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useStore } from '@/composition/store';
import { listOfLabels } from '@/composition/data/shared-data';
import { retryFailedLoads } from '@/composition/providers/load-app';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { focusPageHeading } from '@/shared/lib/focus';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';

/** Shown on every page while shared data could not be read: what is missing, and Try again. */
export function LoadErrorBanner() {
  const failures = useStore((s) => s.loadFailures);
  const retrying = useRef(false);
  if (failures.length === 0) return null;

  async function retry(): Promise<void> {
    if (retrying.current) return;
    retrying.current = true;
    await retryFailedLoads();
    retrying.current = false;
    // The banner and its button go: focus what stays.
    if (useStore.getState().loadFailures.length === 0) focusPageHeading();
  }

  const what = listOfLabels(failures);
  return (
    <Alert variant="destructive" className="mb-4 print:hidden">
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>
          {what.charAt(0).toUpperCase() + what.slice(1)} could not be loaded.
          {!isAuthEnabled() && ' Check that this browser allows sites to store data.'}
        </span>
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => void retry()}>
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  );
}
