'use client';

import type { ReactNode } from 'react';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { cn } from '@/shared/lib/utils';
import { AlertDialogCancel, AlertDialogFooter } from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { exportPortfolio } from './export-portfolio';

const { Icon: Warning } = STATUS_TONE.warning;

export interface FocusHandlers {
  onOpenAutoFocus: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

/** A long list that scrolls inside the dialog, by keyboard too. */
export function ScrollRegion({ label, className = 'max-h-48', children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className={cn('overflow-y-auto rounded-md border p-3 text-left text-sm', className)}>
      {children}
    </div>
  );
}

/** A warning with its icon. */
export function WarningLine({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-start gap-2">
      <Warning className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
      {children}
    </span>
  );
}

/** What the import skips or reads its own way. */
export function Notes({ notes }: { notes: readonly string[] | undefined }) {
  if (!notes?.length) return null;
  return (
    <ScrollRegion label="Changes to the file">
      <ul className="grid gap-1">
        {notes.map((note) => (
          <li key={note}>
            <WarningLine>{note}</WarningLine>
          </li>
        ))}
      </ul>
    </ScrollRegion>
  );
}

/** Cancel and `confirm`. When there is no copy to put back, or one that goes with the page, it says so and offers an export. */
export function ConfirmFooter({ hasRoom, confirm }: { hasRoom: boolean; confirm: ReactNode }) {
  const isLimited = !hasRoom || isAuthEnabled();
  return (
    <>
      {isLimited && (
        <p className="text-sm">
          <WarningLine>
            {hasRoom
              ? 'The team’s copy to put back is kept by this page only: once it is reloaded or closed, this cannot be undone.'
              : 'This browser has no room to keep a copy of the current data, so this cannot be undone.'}
          </WarningLine>
        </p>
      )}
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        {isLimited && (
          <Button variant="outline" onClick={() => void exportPortfolio()}>
            Export JSON
          </Button>
        )}
        {confirm}
      </AlertDialogFooter>
    </>
  );
}
