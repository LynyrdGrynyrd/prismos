'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { DalHttpError, getDAL, StorageFullError } from '@/composition/store/dal-provider';
import { replaceProblem } from '@/composition/data/data-problem';
import { placeOf } from '@/composition/data/import-export';
import { hasRoomForCopy, readPreviousData } from '@/composition/data/previous-data';
import { replaceAll } from '@/composition/data/replace-all';
import { savesSettled } from '@/composition/store/shared-records';
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import * as z from '@/shared/lib/zod';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { focusPageHeading } from '@/shared/lib/focus';
import { cn } from '@/shared/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { exportPortfolio } from './export-portfolio';
import { undoRequest, type ImportProblems, type ReplaceAllRequest } from './replace-all-requests';

const { Icon: Danger } = STATUS_TONE.danger;
const { Icon: Warning } = STATUS_TONE.warning;

const ENTITIES = [
  { key: 'projects', label: 'Projects', one: 'project', many: 'projects' },
  { key: 'ideas', label: 'Ideas', one: 'idea', many: 'ideas' },
  { key: 'gateReviews', label: 'Gate reviews', one: 'gate review', many: 'gate reviews' },
  { key: 'postLaunchReviews', label: 'Post-launch reviews', one: 'post-launch review', many: 'post-launch reviews' },
  { key: 'scenarios', label: 'Scenarios', one: 'scenario', many: 'scenarios' },
  { key: 'objectives', label: 'Objectives', one: 'objective', many: 'objectives' },
  { key: 'scorecards', label: 'VBS and SPARK scorecards', one: 'VBS or SPARK scorecard', many: 'VBS and SPARK scorecards' },
] as const;

/** The work a project carries with it: a file of project rows brings none of it back. */
type SnapshotProject = ReplaceAllRequest['snapshot']['projects'][number];
const WITHIN_PROJECTS: readonly { label: string; count: (project: SnapshotProject) => number }[] = [
  {
    label: 'PRISM scorecards',
    count: ({ prismEvaluations }) => prismEvaluations.flatMap((e) => e.raterScores).filter((card) => card.criterionScores.some((c) => c.subFactorScores.length > 0)).length,
  },
  { label: 'Risks', count: ({ risks = [] }) => risks.length },
  { label: 'Customer trials', count: ({ customerQualifications = [] }) => customerQualifications.flatMap((q) => q.trials).length },
];

const inAll = (projects: readonly SnapshotProject[], count: (project: SnapshotProject) => number) => projects.reduce((sum, project) => sum + count(project), 0);

type Counts = Record<(typeof ENTITIES)[number]['key'], number>;
type PageLoadedCounts = Pick<Counts, 'gateReviews' | 'postLaunchReviews' | 'scenarios'>;

/**
 * How many reviews and scenarios storage holds. They load only on the pages that show them, and a
 * failed load leaves the store's list empty, so the store alone can read 0. Reading storage leaves
 * the store alone: reloading it could drop an edit still being saved.
 */
export async function storedPageLoadedCounts(): Promise<PageLoadedCounts> {
  const dal = getDAL();
  const [gateReviews, postLaunchReviews, scenarios] = await Promise.all([
    dal.gateReviews.list(),
    dal.postLaunchReviews.list(),
    dal.scenarios.list(),
  ]);
  return { gateReviews: gateReviews.length, postLaunchReviews: postLaunchReviews.length, scenarios: scenarios.length };
}

/** How long the toast that offers Undo stays; Settings, Data Management offers it until the next replace. */
const UNDO_TOAST_MS = 10_000;

/** Puts back what the last replace took away. */
async function undoLastReplace(): Promise<void> {
  const previous = readPreviousData();
  if (previous) await applyReplaceAll(undoRequest(previous));
  else toast.error('There is no copy to put back.');
}

/**
 * Replaces all shared data, reloads the store from the DAL and toasts the counts, with Undo. The
 * dialog calls it on confirm; Load Sample Data calls it directly when there is nothing to lose.
 * `keepCopy` is false when the user went ahead without room for one. Resolves false after a
 * failure, which it has already reported.
 */
export async function applyReplaceAll(request: ReplaceAllRequest, keepCopy = true): Promise<boolean> {
  const problem = replaceProblem();
  if (problem) {
    toast.error(`${request.failed} ${problem}`);
    return false;
  }
  let kept: boolean;
  try {
    // An edit still waiting to be saved belongs to the data it was made in, and to its copy.
    await flushQueuedPrismProjectWrites();
    await savesSettled();
    kept = await replaceAll(request.snapshot, { ...request.options, ...(keepCopy ? { replacedBy: request.source } : {}) });
  } catch (error) {
    console.error(request.failed, error);
    toast.error(`${request.failed} ${refusalOf(request, error)}`);
    // The replace read what is stored first: what the page saves next must be made from the same copy.
    await reloadSharedData();
    return false;
  }
  await reloadSharedData();
  const counts = ENTITIES.map(({ key, one, many }) => ({ n: added(request, key), one, many }))
    .filter(({ n }) => n > 0)
    .map(({ n, one, many }) => `${n} ${n === 1 ? one : many}`);
  const message = counts.length > 0 ? `${request.done}: ${counts.join(', ')}` : request.done;
  if (kept) toast.success(message, { duration: UNDO_TOAST_MS, action: { label: 'Undo', onClick: () => void undoLastReplace() } });
  else toast.success(message);
  return true;
}

/** Why a replace changed nothing, naming the record when one record is why. */
function refusalOf(request: ReplaceAllRequest, error: unknown): string {
  if (error instanceof StorageFullError) return "This browser's storage has no room for it.";
  if (error instanceof z.ZodError) {
    const [issue] = error.issues;
    const place = placeOf(request.snapshot, issue?.path ?? []);
    return `${place.charAt(0).toUpperCase()}${place.slice(1)} ${issue?.code === 'custom' ? issue.message : 'is not valid'}.`;
  }
  if (!(error instanceof DalHttpError)) return isAuthEnabled() ? 'The server could not be reached.' : 'The data could not be stored.';
  return error.status === 401 ? 'You were signed out. Sign in again first.' : `The server refused it (error ${error.status}).`;
}

/** How many records of a kind the replace writes; a snapshot may leave objectives and scorecards to their default, none. */
function added(request: ReplaceAllRequest, key: keyof Counts): number {
  return (request.snapshot[key] ?? []).length;
}

/**
 * Asks before any replacement of all shared data, or lists what stops an import. Cancel has the focus. The dialog has no trigger,
 * so it hands focus back to the control that opened it, or to the page heading once a replace has
 * removed that control.
 */
export function ReplaceAllDialog({ request, onClose }: { request: ReplaceAllRequest | ImportProblems | null; onClose: () => void }) {
  const opener = useRef<HTMLElement | null>(null);

  function restoreFocus(): void {
    if (opener.current?.isConnected) opener.current.focus();
    else focusPageHeading();
  }

  const focus = {
    onOpenAutoFocus: () => {
      // Runs before the dialog moves focus, so this is still the opener.
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      restoreFocus();
    },
  };

  return (
    <AlertDialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && 'problems' in request && <ImportProblemsContent {...request} {...focus} />}
      {request && 'snapshot' in request && (
        <ReplaceAllDialogContent
          request={request}
          {...focus}
          onConfirm={(keepCopy) =>
            void applyReplaceAll(request, keepCopy).then(() => {
              if (document.activeElement === document.body) restoreFocus();
            })
          }
        />
      )}
    </AlertDialog>
  );
}

interface FocusHandlers {
  onOpenAutoFocus: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

/** A long list that scrolls inside the dialog, by keyboard too. */
function ScrollRegion({ label, className = 'max-h-48', children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className={cn('overflow-y-auto rounded-md border p-3 text-left text-sm', className)}>
      {children}
    </div>
  );
}

/** Every cell to fix, by the row a spreadsheet shows. */
function ImportProblemsContent({ title, problems, ...focus }: ImportProblems & FocusHandlers) {
  return (
    <AlertDialogContent className="max-w-2xl" {...focus}>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>
          {problems.length === 1 ? 'Fix 1 cell and import the file again.' : `Fix ${problems.length} cells and import the file again.`}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <ScrollRegion label="Cells to fix" className="max-h-[55vh]">
        <table className="w-full tabular-nums">
          <thead>
            <tr className="text-left align-top">
              {['Row', 'Project', 'Column', 'Problem'].map((heading) => (
                <th key={heading} scope="col" className="pb-1 pr-3 font-medium last:pr-0">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {problems.map(({ row, project, column, problem }, i) => (
              <tr key={i} className="align-top">
                <td className="py-0.5 pr-3">{row}</td>
                <td className="py-0.5 pr-3 wrap-anywhere">{project}</td>
                <td className="py-0.5 pr-3">{column}</td>
                <td className="py-0.5 wrap-anywhere">{problem}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      <AlertDialogFooter>
        <AlertDialogCancel>Close</AlertDialogCancel>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}

/** Reads the store only while the dialog is open. */
function ReplaceAllDialogContent({
  request,
  onConfirm,
  ...focus
}: FocusHandlers & {
  request: ReplaceAllRequest;
  onConfirm: (keepCopy: boolean) => void;
}) {
  const [stored, setStored] = useState<Partial<PageLoadedCounts>>({});
  const [unreadable, setUnreadable] = useState(false);
  useEffect(() => {
    let open = true;
    storedPageLoadedCounts().then(
      (counts) => open && setStored(counts),
      (error: unknown) => {
        console.error('[ReplaceAllDialog] Stored reviews and scenarios could not be counted.', error);
        if (open) setUnreadable(true);
      },
    );
    return () => {
      open = false;
    };
  }, []);
  // Measured once: the answer holds while the dialog is open, and measuring writes to storage.
  const [hasRoom] = useState(() => hasRoomForCopy(request.snapshot));
  const problem = replaceProblem() ?? (unreadable ? 'The data stored now could not be read. Reload the page first.' : null);
  const projects = useStore((s) => s.prismProjects);
  const current = useStore(
    useShallow(
      (s): Counts => ({
        projects: s.prismProjects.length,
        ideas: s.prismIdeas.length,
        gateReviews: s.gateReviews.length,
        postLaunchReviews: s.postLaunchReviews.length,
        scenarios: s.scenarios.length,
        objectives: s.objectives.length,
        scorecards: s.scorecards.length,
      }),
    ),
  );

  if (problem) {
    return (
      <AlertDialogContent {...focus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{request.title}</AlertDialogTitle>
          <AlertDialogDescription className="flex items-start gap-2 text-left text-destructive">
            <Danger className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {problem}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Close</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    );
  }

  return (
    <AlertDialogContent className="max-h-[90vh] overflow-y-auto" {...focus}>
      <AlertDialogHeader>
        <AlertDialogTitle>{request.title}</AlertDialogTitle>
        <AlertDialogDescription asChild>
          <table className="w-full text-left tabular-nums">
            <thead>
              <tr>
                <th scope="col" className="font-medium">
                  <span className="sr-only">Record</span>
                </th>
                <th scope="col" className="text-right font-medium">Removed</th>
                <th scope="col" className="text-right font-medium">Added</th>
              </tr>
            </thead>
            <tbody>
              {[
                ...ENTITIES.map(({ key, label }) => ({
                  label,
                  removed: Math.max(current[key], stored[key as keyof PageLoadedCounts] ?? 0),
                  brought: added(request, key),
                })),
                ...WITHIN_PROJECTS.map(({ label, count }) => ({ label, removed: inAll(projects, count), brought: inAll(request.snapshot.projects, count) })),
              ].map(({ label, removed, brought }) => (
                <tr key={label}>
                  <th scope="row" className="font-normal">{label}</th>
                  <td className="text-right">{removed}</td>
                  <td className="text-right">{brought}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AlertDialogDescription>
      </AlertDialogHeader>
      {request.notes && request.notes.length > 0 && (
        <ScrollRegion label="Changes to the file">
          <ul className="grid gap-1">
            {request.notes.map((note) => (
              <li key={note} className="flex items-start gap-2">
                <Warning className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                {note}
              </li>
            ))}
          </ul>
        </ScrollRegion>
      )}
      {request.listProjects && request.snapshot.projects.length > 0 && (
        <ScrollRegion label="Projects in the file">
          <ul className="grid gap-0.5">
            {request.snapshot.projects.map((project) => (
              <li key={project.id} className="wrap-anywhere">{project.name}</li>
            ))}
          </ul>
        </ScrollRegion>
      )}
      {(!hasRoom || isAuthEnabled()) && (
        <p className="flex items-start gap-2 text-sm">
          <Warning className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          {hasRoom
            ? 'The team’s copy to put back is kept by this page only: once it is reloaded or closed, this cannot be undone.'
            : 'This browser has no room to keep a copy of the current data, so this cannot be undone.'}
        </p>
      )}
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        {(!hasRoom || isAuthEnabled()) && (
          <Button variant="outline" onClick={() => void exportPortfolio()}>
            Export JSON
          </Button>
        )}
        <AlertDialogAction
          variant={request.destructive ? 'destructive' : 'default'}
          onClick={() => onConfirm(hasRoom)}
        >
          {request.confirmLabel}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
