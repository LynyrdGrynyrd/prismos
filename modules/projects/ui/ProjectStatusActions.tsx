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

          {/* Discontinue */}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">Discontinue</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Discontinue project?</AlertDialogTitle>
                <AlertDialogDescription>
                  This project will be discontinued. You can restore it within 30 days.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    onUpdate({ status: 'killed' });
                  }}
                >
                  Discontinue
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {launched && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm">Mark Complete</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Mark project as complete?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This marks the project as successfully completed. You can reopen it if needed.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() =>
                      onUpdate({ status: 'completed' })
                    }
                  >
                    Mark Complete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </>
      )}

      {status === 'on-hold' && (
        <>
          <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'active' })}>
            Reactivate
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">Discontinue</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Discontinue project?</AlertDialogTitle>
                <AlertDialogDescription>
                  This project will be discontinued. You can restore it within 30 days.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    onUpdate({ status: 'killed' });
                  }}
                >
                  Discontinue
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}

      {status === 'red-flag' && (
        <>
          <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'active' })}>
            Reactivate
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">Discontinue</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Discontinue project?</AlertDialogTitle>
                <AlertDialogDescription>
                  This project will be discontinued. You can restore it within 30 days.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    onUpdate({ status: 'killed' });
                  }}
                >
                  Discontinue
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {launched && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm">Mark Complete</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Mark project as complete?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This marks the project as successfully completed. You can reopen it if needed.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() =>
                      onUpdate({ status: 'completed' })
                    }
                  >
                    Mark Complete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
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
