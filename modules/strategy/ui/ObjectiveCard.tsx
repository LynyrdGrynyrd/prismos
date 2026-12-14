'use client';

import { useId, useRef } from 'react';
import Link from 'next/link';
import { Check, Minus, Pencil, Trash2 } from 'lucide-react';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import type { PrismProject } from '@/modules/projects/model';
import { keyResultProgress, objectiveProgress, progressPercent, servesObjective, type KeyResult, type Objective } from '@/modules/strategy/model';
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
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { formatDate } from '@/shared/lib/format-utils';
import { ObjectiveDialog } from './ObjectiveDialog';
import { krAmount, krRange, objectiveAnchorId, unmeasuredReason } from './objective-text';

/**
 * Progress as a bar and a whole percent (`progressPercent`), with "Done" when `done`; or, with no
 * progress, `empty` and an icon.
 */
function ProgressLine({ progress, done, empty }: { progress: number | null; done: boolean; empty: string }) {
  if (progress === null) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm">
        <Minus className="h-4 w-4 shrink-0" aria-hidden="true" />
        {empty}
      </span>
    );
  }
  const percent = progressPercent(progress);
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className="h-2 w-full max-w-48 overflow-hidden rounded-full bg-muted [print-color-adjust:exact]">
        <span
          className="block h-full rounded-full [print-color-adjust:exact]"
          style={{ width: `${percent}%`, background: 'var(--viz-emphasis)' }}
        />
      </span>
      <span className="text-sm tabular-nums">{percent}%</span>
      {done && (
        <span className="inline-flex items-center gap-1 text-sm font-medium">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          Done
        </span>
      )}
    </span>
  );
}

function KeyResultRow({ kr }: { kr: KeyResult }) {
  const progress = keyResultProgress(kr);
  const facts = [krRange(kr), `Current ${krAmount(kr.current)}`];
  if (kr.dueDate !== null) facts.push(`Due ${formatDate(kr.dueDate)}`);
  return (
    <li className="flex flex-col gap-1">
      <span className="text-sm font-medium">{kr.title}</span>
      <span className="text-sm text-muted-foreground">{facts.join(' · ')}</span>
      <ProgressLine progress={progress} done={progress === 1} empty={unmeasuredReason(kr)} />
    </li>
  );
}

/**
 * One objective on the strategy page (S-06): its progress, its key results, the projects that
 * serve it, and Edit and Delete. Deleting removes its id from those projects.
 */
export function ObjectiveCard({
  objective,
  projects,
  onDeleted,
}: {
  objective: Objective;
  projects: PrismProject[];
  /** Called once the card is going, to put focus somewhere that stays. */
  onDeleted: () => void;
}) {
  const deleteObjective = useStore((s) => s.deleteObjective);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:portfolio-config'));
  const deleting = useRef(false);
  const { progress, measured } = objectiveProgress(objective);
  const linked = projects.filter((project) => servesObjective(project, objective));
  const meta = [objective.owner, objective.period].filter((part) => part !== '').join(' · ');
  const total = objective.keyResults.length;
  const headingId = useId();

  return (
    // The target of the coverage card's links (S-08); scroll-mt clears the sticky header.
    <Card id={objectiveAnchorId(objective.id)} role="article" aria-labelledby={headingId} className="scroll-mt-20">
      <CardHeader className="flex flex-row flex-wrap items-start gap-2 space-y-0">
        {/* Edit and Delete wrap below the title before it gets narrower than 12rem (A-32). */}
        <div className="min-w-0 flex-1 basis-48">
          <h3 id={headingId} className="font-semibold leading-snug">
            {objective.title}
          </h3>
          {meta !== '' && <p className="text-sm text-muted-foreground">{meta}</p>}
        </div>
        {canEdit && (
          <>
            <ObjectiveDialog
              objective={objective}
              trigger={
                <Button variant="ghost" size="sm" aria-label={`Edit ${objective.title}`}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit
                </Button>
              }
            />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" aria-label={`Delete ${objective.title}`}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent
                onCloseAutoFocus={(event) => {
                  // Delete once the dialog has closed, then focus what stays: the card and its trigger go.
                  if (!deleting.current) return;
                  event.preventDefault();
                  deleteObjective(objective.id);
                  onDeleted();
                }}
              >
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete &ldquo;{objective.title}&rdquo;?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {linked.length === 0
                      ? 'No projects link to it.'
                      : `${linked.length} project${linked.length === 1 ? ' links' : 's link'} to it; their links are removed.`}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() => {
                      deleting.current = true;
                    }}
                  >
                    Delete Objective
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {total === 0 ? (
          <p className="text-sm text-muted-foreground">No key results</p>
        ) : (
          <div className="flex flex-col gap-1">
            {/* Done only when every key result is measured and finished, not the measured ones alone. */}
            <ProgressLine progress={progress} done={progress === 1 && measured === total} empty="Not measured" />
            <span className="text-sm text-muted-foreground">{`${measured} of ${total} key results measured`}</span>
          </div>
        )}
        {total > 0 && (
          <ul aria-label={`Key results of ${objective.title}`} className="flex flex-col gap-3">
            {objective.keyResults.map((kr) => (
              <KeyResultRow key={kr.id} kr={kr} />
            ))}
          </ul>
        )}
        <p className="text-sm">
          <span className="font-medium">Projects</span>{' '}
          {linked.length === 0
            ? 'None'
            : linked.map((project, i) => (
                <span key={project.id}>
                  {i > 0 && ' · '}
                  <Link href={`/pipeline/${project.id}`} className="underline underline-offset-2 hover:text-primary">
                    {project.name}
                  </Link>
                </span>
              ))}
        </p>
      </CardContent>
    </Card>
  );
}
