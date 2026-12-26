'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { recordsShown } from '@/composition/store/records-shown';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { DalHttpError, StorageFullError } from '@/composition/store/dal-provider';
import { replaceProblem } from '@/composition/data/data-problem';
import { placeOf } from '@/composition/data/import-export';
import { getPreviousDataInfo, hasRoomForCopy, readPreviousData, type PreviousUpdate } from '@/composition/data/previous-data';
import { replaceAll } from '@/composition/data/replace-all';
import { saveProjects } from '@/composition/data/save-projects';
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
import { CsvUpdateContent, countsText } from './CsvUpdateContent';
import { ConfirmFooter, Notes, ScrollRegion, type FocusHandlers } from './replace-all-parts';
import { undoRequest, type CsvUpdate, type ImportProblems, type ReplaceAllRequest } from './replace-all-requests';

const { Icon: Danger } = STATUS_TONE.danger;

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
  { label: 'Assumptions', count: ({ assumptions = [] }) => assumptions.length },
  { label: 'Customer trials', count: ({ customerQualifications = [] }) => customerQualifications.flatMap((q) => q.trials).length },
];

const inAll = (projects: readonly SnapshotProject[], count: (project: SnapshotProject) => number) => projects.reduce((sum, project) => sum + count(project), 0);

type Counts = Record<(typeof ENTITIES)[number]['key'], number>;

/** How long the toast that offers Undo stays; Settings, Data Management offers it until the next replace or CSV update. */
const UNDO_TOAST_MS = 10_000;

/** The version of everything the store holds: a record added, changed or deleted gives another text. */
function versionsShown(): string {
  return JSON.stringify(Object.values(recordsShown(useStore.getState())).map((records) => records.map(({ id, updatedAt }) => `${id} ${updatedAt}`)));
}

/** Puts back what the last replace took away, unless someone has changed the data `since`: Undo would take that away unseen. */
async function undoLastReplace(since: string): Promise<void> {
  const previous = readPreviousData();
  if (!previous || 'writes' in previous) {
    toast.error('There is no copy to put back.');
    return;
  }
  await reloadSharedData();
  if (versionsShown() === since) await applyReplaceAll(undoRequest(previous));
  else toast.error('Nothing was undone: the data has changed since. Settings, Data Management can still put the earlier data back, and lists what goes.');
}

/**
 * Replaces all shared data, reloads the store from the DAL and toasts the counts, with Undo. The
 * dialog calls it on confirm; Load Sample Data calls it directly when there is nothing to lose.
 * `keepCopy` is false when the user went ahead without room for one. Resolves false after a
 * failure, which it has already reported.
 */
export function applyReplaceAll(request: ReplaceAllRequest, keepCopy = true): Promise<boolean> {
  const counts = ENTITIES.map(({ key, one, many }) => ({ n: addedCount(request, key), one, many }))
    .filter(({ n }) => n > 0)
    .map(({ n, one, many }) => `${n} ${n === 1 ? one : many}`);
  return storeAndSay({
    write: () => replaceAll(request.snapshot, { ...request.options, ...(keepCopy ? { replacedBy: request.source } : {}) }),
    done: counts.length > 0 ? `${request.done}: ${counts.join(', ')}` : request.done,
    failed: request.failed,
    refusal: (error) => refusalOf(error, request.snapshot),
    undo: (versions) => void undoLastReplace(versions),
  });
}

/** Stores what a CSV update's list showed, all or none; nothing once one of its projects has changed since. */
function applyCsvUpdate({ file, added, changes }: CsvUpdate, keepCopy: boolean): Promise<boolean> {
  const writes = [
    ...changes.map(({ before, after }) => ({ id: before.id, base: before.updatedAt, project: after })),
    ...added.map((project) => ({ id: project.id, base: null, project })),
  ];
  let previous: PreviousUpdate | null = null;
  return storeAndSay({
    write: async () => {
      previous = await saveProjects(writes, keepCopy ? { replacedBy: file } : 'leave');
      return keepCopy;
    },
    done: `${file}: ${countsText([[changes.length, 'updated'], [added.length, 'added']])}`,
    failed: `${file} was not imported.`,
    refusal: (error) => (isChanged(error) ? 'One of its projects has changed since the list was made. Choose the file again.' : refusalOf(error)),
    undo: () => previous && void undoUpdate(previous),
  });
}

/** Puts back what a CSV update changed, all or none: nothing once one of its projects has changed since. */
async function undoUpdate({ writes, replacedBy, replacedAt }: PreviousUpdate): Promise<void> {
  await storeAndSay({
    write: async () => {
      // The kept copy is a later update's when two were made in a row: that one stays.
      await saveProjects(writes, getPreviousDataInfo()?.replacedAt === replacedAt ? 'drop' : 'leave');
      return false;
    },
    done: `The projects are as before ${replacedBy}`,
    failed: 'Nothing was undone.',
    refusal: (error) => (isChanged(error) ? changedSince(writes) : refusalOf(error)),
  });
}

/** Names the projects that are no longer the copy a write was made from, as the store has them. */
function changedSince(writes: PreviousUpdate['writes']): string {
  const shown = new Map(useStore.getState().prismProjects.map((project) => [project.id, project]));
  const changed = writes.filter(({ id, base }) => (shown.get(id)?.updatedAt ?? null) !== base);
  const names = changed.map(({ id, project }) => `“${shown.get(id)?.name ?? project?.name ?? 'A deleted project'}”`);
  // None differs when a project it would remove has gained a review, a scorecard or a scenario.
  if (names.length === 0) return 'One of the projects has records of its own now.';
  return `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''} ${names.length === 1 ? 'has' : 'have'} changed since.`;
}

/** The DAL refused a write for what someone else stored, or deleted, since it was made. */
const isChanged = (error: unknown) => error instanceof DalHttpError && [404, 409].includes(error.status);

/** One write of shared data, and what to say of it. */
interface SharedWrite {
  /** Resolves to whether a copy was kept for Undo. */
  write: () => Promise<boolean>;
  /** The success toast. */
  done: string;
  /** The error toast: this, then why. */
  failed: string;
  refusal: (error: unknown) => string;
  /** The success toast's Undo; it gets the versions the store held when the toast was shown. */
  undo?: (versions: string) => void;
}

/** Runs one write of shared data, reloads the store from the DAL and says what happened. Resolves to whether it was stored. */
async function storeAndSay({ write, done, failed, refusal, undo }: SharedWrite): Promise<boolean> {
  const problem = replaceProblem();
  if (problem) {
    toast.error(`${failed} ${problem}`);
    return false;
  }
  let kept: boolean;
  try {
    // An edit still waiting to be saved belongs to the data it was made in, and to its copy.
    await flushQueuedPrismProjectWrites();
    await savesSettled();
    kept = await write();
  } catch (error) {
    console.error(failed, error);
    // The write read what is stored first: what the page saves next must be made from the same copy, and the
    // reason names what is stored now.
    await reloadSharedData();
    toast.error(`${failed} ${refusal(error)}`);
    return false;
  }
  await reloadSharedData();
  if (kept && undo) {
    const versions = versionsShown();
    toast.success(done, { duration: UNDO_TOAST_MS, action: { label: 'Undo', onClick: () => undo(versions) } });
  } else {
    toast.success(done);
  }
  return true;
}

/** Why a replace changed nothing, naming the record when one record is why. */
function refusalOf(error: unknown, snapshot?: ReplaceAllRequest['snapshot']): string {
  if (error instanceof StorageFullError) return "This browser's storage has no room for it.";
  if (snapshot && error instanceof z.ZodError) {
    const [issue] = error.issues;
    const place = placeOf(snapshot, issue?.path ?? []);
    return `${place.charAt(0).toUpperCase()}${place.slice(1)} ${issue?.code === 'custom' ? issue.message : 'is not valid'}.`;
  }
  if (!(error instanceof DalHttpError)) return isAuthEnabled() ? 'The server could not be reached.' : 'The data could not be stored.';
  if (error.status === 409) return 'Someone changed the data meanwhile. Try again.';
  return error.status === 401 ? 'You were signed out. Sign in again first.' : `The server refused it (error ${error.status}).`;
}

/** How many records of a kind the replace writes; a snapshot may leave objectives and scorecards to their default, none. */
function addedCount(request: ReplaceAllRequest, key: keyof Counts): number {
  return (request.snapshot[key] ?? []).length;
}

/**
 * Asks before any replacement of all shared data, or lists what stops an import. Cancel has the focus. The dialog has no trigger,
 * so it hands focus back to the control that opened it, or to the page heading once a replace has
 * removed that control.
 */
export function ReplaceAllDialog({ request, onClose }: { request: ReplaceAllRequest | ImportProblems | CsvUpdate | PreviousUpdate | null; onClose: () => void }) {
  const opener = useRef<HTMLElement | null>(null);

  function restoreFocus(): void {
    if (opener.current?.isConnected) opener.current.focus();
    else focusPageHeading();
  }

  /** Once the replace or the update is stored: its opener may have gone with the data. */
  const refocus = () => {
    if (document.activeElement === document.body) restoreFocus();
  };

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
          onConfirm={(keepCopy) => void applyReplaceAll(request, keepCopy).then(refocus)}
        />
      )}
      {request && 'changes' in request && (
        <CsvUpdateContent update={request} {...focus} onConfirm={(keepCopy) => void applyCsvUpdate(request, keepCopy).then(refocus)} />
      )}
      {request && 'writes' in request && <PutBackContent update={request} {...focus} onConfirm={() => void undoUpdate(request).then(refocus)} />}
    </AlertDialog>
  );
}

/** Asks before a CSV update is taken back. */
function PutBackContent({ update: { replacedBy, writes }, onConfirm, ...focus }: { update: PreviousUpdate; onConfirm: () => void } & FocusHandlers) {
  const toPutBack = writes.filter(({ project }) => project !== null).length;
  return (
    <AlertDialogContent {...focus}>
      <AlertDialogHeader>
        <AlertDialogTitle className="wrap-anywhere">{`Put back the projects from before ${replacedBy}?`}</AlertDialogTitle>
        <AlertDialogDescription>{countsText([[toPutBack, 'to put back'], [writes.length - toPutBack, 'to remove']])}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction onClick={onConfirm}>Put it back</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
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
        <table className="w-full table-fixed text-xs tabular-nums sm:text-sm">
          <thead>
            <tr className="text-left align-top">
              {[['Row', 'w-10'], ['Project', 'w-1/4'], ['Column', 'w-1/4'], ['Problem', '']].map(([heading, width]) => (
                <th key={heading} scope="col" className={cn('pb-1 pr-3 font-medium last:pr-0', width)}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {problems.map(({ row, project, column, problem }, i) => (
              <tr key={i} className="align-top">
                <td className="py-0.5 pr-3">{row}</td>
                <td className="py-0.5 pr-3 wrap-anywhere">{project}</td>
                <td className="py-0.5 pr-3 wrap-anywhere">{column}</td>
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
  // Reviews and scenarios load only on the pages that show them, and a team changes the rest meanwhile.
  useEffect(() => void reloadSharedData(), []);
  // What `replaceProblem` reads of it: a kind that did not load shows as the reason.
  useStore((s) => s.loadFailures);
  // Measured once: the answer holds while the dialog is open, and measuring writes to storage.
  const [hasRoom] = useState(() => hasRoomForCopy(request.snapshot));
  const problem = replaceProblem();
  const projects = useStore((s) => s.prismProjects);
  const current = useStore(useShallow((s): Counts => Object.fromEntries(Object.entries(recordsShown(s)).map(([key, records]) => [key, records.length])) as Counts));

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
                  removed: current[key],
                  brought: addedCount(request, key),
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
      <Notes notes={request.notes} />
      {request.listProjects && request.snapshot.projects.length > 0 && (
        <ScrollRegion label="Projects in the file">
          <ul className="grid gap-0.5">
            {request.snapshot.projects.map((project) => (
              <li key={project.id} className="wrap-anywhere">{project.name}</li>
            ))}
          </ul>
        </ScrollRegion>
      )}
      <ConfirmFooter
        hasRoom={hasRoom}
        confirm={
          <AlertDialogAction variant={request.destructive ? 'destructive' : 'default'} onClick={() => onConfirm(hasRoom)}>
            {request.confirmLabel}
          </AlertDialogAction>
        }
      />
    </AlertDialogContent>
  );
}
