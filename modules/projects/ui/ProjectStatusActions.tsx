'use client';

import { useState } from 'react';
import type { PrismProject } from '@/modules/projects/model/prism-project';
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

interface ProjectStatusActionsProps {
  status: PrismProject['status'];
  stage: PrismProject['stage'];
  killedAt?: string | undefined;
  onUpdate: (patch: Partial<PrismProject>) => void;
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
  onUpdate,
}: ProjectStatusActionsProps) {
  const [mountedAt] = useState(() => Date.now());

  const restoreExpired = killedAt
    ? mountedAt - new Date(killedAt).getTime() > 30 * 24 * 60 * 60 * 1000
    : false;
  const launched = stage === 'launch' || stage === 'post-launch';

  const discontinue = (
    <ConfirmStatusChange
      label="Discontinue"
      variant="destructive"
      title="Discontinue project?"
      description="This project will be discontinued. You can restore it within 30 days."
      onConfirm={() => onUpdate({ status: 'killed' })}
    />
  );
  const markComplete = launched && (
    <ConfirmStatusChange
      label="Mark Complete"
      variant="outline"
      title="Mark project as complete?"
      description="This marks the project as successfully completed. You can reopen it if needed."
      onConfirm={() => onUpdate({ status: 'completed' })}
    />
  );

  return (
    <div className="flex flex-wrap gap-2">
      {status === 'active' && (
        <>
          <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'on-hold' })}>
            Put On Hold
          </Button>
          <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'red-flag' })}>
            Raise Red Flag
          </Button>
          {discontinue}
          {markComplete}
        </>
      )}

      {status === 'on-hold' && (
        <>
          <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'active' })}>
            Reactivate
          </Button>
          {discontinue}
        </>
      )}

      {status === 'red-flag' && (
        <>
          <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'active' })}>
            Reactivate
          </Button>
          {discontinue}
          {markComplete}
        </>
      )}

      {status === 'killed' && (
        <Button
          variant="outline"
          size="sm"
          disabled={restoreExpired}
          title={restoreExpired ? 'Restore window expired' : undefined}
          onClick={() => onUpdate({ status: 'active' })}
        >
          Restore
        </Button>
      )}

      {status === 'completed' && (
        <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'active' })}>
          Reopen
        </Button>
      )}
    </div>
  );
}
