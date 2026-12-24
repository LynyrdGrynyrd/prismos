'use client';

import { useEffect } from 'react';
import { CopyErrorDetails } from '@/shared/components/CopyErrorDetails';

// Plain classes, not Button: every page carries this screen, and Button brings a class-merging library.
const BUTTON = 'rounded-md border border-primary px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/** What a route shows when it fails: another try, and the details to paste into a report. */
export function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Something went wrong</h1>
      <p className="max-w-md text-muted-foreground">This page stopped working. To report it, copy the details into your message.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => reset()} className={`${BUTTON} bg-primary text-primary-foreground`}>
          Try again
        </button>
        <CopyErrorDetails error={error} className={BUTTON} />
      </div>
    </div>
  );
}
