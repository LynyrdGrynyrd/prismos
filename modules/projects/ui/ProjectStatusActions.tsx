'use client';

import { useEffect, useRef, useState } from 'react';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { canComplete, restoreClosedAt } from '@/modules/projects/model/project-lifecycle';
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
import { formatDate } from '@/shared/lib/format-utils';

interface ProjectStatusActionsProps {
  status: PrismProject['status'];
  stage: PrismProject['stage'];
  killedAt?: string | undefined;
  onStatusChange: (status: PrismProject['status']) => void;
}

/** A status change behind a confirm dialog: the trigger and the confirm button carry the same label. */
function ConfirmStatusChange({
  label,
  variant,
  title,
  description,
  onConfirm,
}: {
  label: string;
  variant: 'destructive' | 'outline';
  title: string;
  description: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant={variant} size="sm">{label}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{label}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ProjectStatusActions({
  status,
  stage,
  killedAt,
  onStatusChange,
}: ProjectStatusActionsProps) {
  const [mountedAt] = useState(() => Date.now());
  // A change swaps the buttons out from under the one pressed: focus the new first one, not <body>.
  const actions = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    actions.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [status]);
  const change = (next: PrismProject['status']) => {
    refocus.current = true;
    onStatusChange(next);
  };

  const closedAt = restoreClosedAt(killedAt, mountedAt);

  const kill = (
    <ConfirmStatusChange
      label="Kill"
      variant="destructive"
      title="Kill this project?"
      description="You can restore it within 30 days."
      onConfirm={() => change('killed')}
    />
  );
  const markComplete = canComplete(stage) && (
    <ConfirmStatusChange
      label="Mark Complete"
      variant="outline"
      title="Mark project as complete?"
      description="This marks the project as successfully completed. You can reopen it if needed."
      onConfirm={() => change('completed')}
    />
  );

  return (
    <div ref={actions} className="flex flex-wrap gap-2">
      {status === 'active' && (
        <>
          <Button variant="outline" size="sm" onClick={() => change('on-hold')}>
            Put On Hold
          </Button>
          <Button variant="outline" size="sm" onClick={() => change('red-flag')}>
            Raise Red Flag
          </Button>
          {kill}
          {markComplete}
        </>
      )}

      {status === 'on-hold' && (
        <>
          <Button variant="outline" size="sm" onClick={() => change('active')}>
            Reactivate
          </Button>
          {kill}
        </>
      )}

      {status === 'red-flag' && (
        <>
          <Button variant="outline" size="sm" onClick={() => change('active')}>
            Reactivate
          </Button>
          {kill}
          {markComplete}
        </>
      )}

      {status === 'killed' && (
        <>
          <Button variant="outline" size="sm" disabled={closedAt !== null} onClick={() => change('active')}>
            Restore
          </Button>
          {/* On screen, not in a title: a disabled button takes no focus and touch shows no title. */}
          {closedAt !== null && (
            <p className="basis-full text-xs text-muted-foreground">Restore window closed {formatDate(closedAt)}</p>
          )}
        </>
      )}

      {status === 'completed' && (
        <Button variant="outline" size="sm" onClick={() => change('active')}>
          Reopen
        </Button>
      )}
    </div>
  );
}
