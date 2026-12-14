'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { getDAL } from '@/composition/store/dal-provider';
import { replaceAll, type ReplaceAllOptions } from '@/composition/data/replace-all';
import type { ReplaceAllSnapshotInput } from '@/composition/data/replace-all-snapshot';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { focusPageHeading } from '@/shared/lib/focus';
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

/** One replacement, waiting for the user to confirm it. */
export interface ReplaceAllRequest {
  /** Names the action and its source: "Replace all data with portfolio.json?" */
  title: string;
  confirmLabel: string;
  snapshot: ReplaceAllSnapshotInput;
  options?: ReplaceAllOptions;
  /** An import's revenue and gridlock threshold; set after the replace, through the portfolio slice. */
  analytics?: { portfolioRevenue: number; gridlockThreshold: number };
  /** Success toast, before the counts: "Cooper Case Studies loaded". */
  done: string;
  failed: string;
  /** Styles the confirm button as destructive: nothing comes back in its place (C-35). */
  destructive?: true;
}

/** Whose data a replace rewrites: in DB mode the team's, on the server, not this browser's (D-07). */
export function replacedData(): string {
  return isAuthEnabled() ? "the team's data" : 'all data';
}

const ENTITIES = [
  { key: 'projects', label: 'Projects', one: 'project', many: 'projects' },
  { key: 'ideas', label: 'Ideas', one: 'idea', many: 'ideas' },
  { key: 'gateReviews', label: 'Gate reviews', one: 'gate review', many: 'gate reviews' },
  { key: 'postLaunchReviews', label: 'Post-launch reviews', one: 'post-launch review', many: 'post-launch reviews' },
  { key: 'scenarios', label: 'Scenarios', one: 'scenario', many: 'scenarios' },
  { key: 'objectives', label: 'Objectives', one: 'objective', many: 'objectives' },
  { key: 'scorecards', label: 'Scorecards', one: 'scorecard', many: 'scorecards' },
] as const;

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

/**
 * Replaces all shared data, reloads the store from the DAL and toasts the counts. The dialog
 * calls it on confirm; Load Sample Data calls it directly when there is nothing to lose.
 * Resolves false after a failure, which it has already reported.
 */
export async function applyReplaceAll(request: ReplaceAllRequest): Promise<boolean> {
  try {
    await replaceAll(request.snapshot, request.options);
  } catch (error) {
    console.error(request.failed, error);
    toast.error(request.failed);
    return false;
  }
  await reloadSharedData();
  if (request.analytics) {
    const { setPortfolioRevenue, setGridlockThreshold } = useStore.getState();
    setPortfolioRevenue(request.analytics.portfolioRevenue);
    setGridlockThreshold(request.analytics.gridlockThreshold);
  }
  const counts = ENTITIES.map(({ key, one, many }) => ({ n: added(request, key), one, many }))
    .filter(({ n }) => n > 0)
    .map(({ n, one, many }) => `${n} ${n === 1 ? one : many}`);
  toast.success(counts.length > 0 ? `${request.done}: ${counts.join(', ')}` : request.done);
  return true;
}

/** How many records of a kind the replace writes; a snapshot may leave objectives and scorecards to their default, none. */
function added(request: ReplaceAllRequest, key: keyof Counts): number {
  return (request.snapshot[key] ?? []).length;
}

/**
 * Asks before any replacement of all shared data. Cancel has the focus. The dialog has no trigger,
 * so it hands focus back to the control that opened it, or to the page heading once a replace has
 * removed that control (C-05).
 */
export function ReplaceAllDialog({ request, onClose }: { request: ReplaceAllRequest | null; onClose: () => void }) {
  const opener = useRef<HTMLElement | null>(null);

  function restoreFocus(): void {
    if (opener.current?.isConnected) opener.current.focus();
    else focusPageHeading();
  }

  return (
    <AlertDialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && (
        <ReplaceAllDialogContent
          request={request}
          onOpenAutoFocus={() => {
            // Runs before the dialog moves focus, so this is still the opener.
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus();
          }}
          onConfirm={() =>
            void applyReplaceAll(request).then(() => {
              if (document.activeElement === document.body) restoreFocus();
            })
          }
        />
      )}
    </AlertDialog>
  );
}

/** Reads the store only while the dialog is open. */
function ReplaceAllDialogContent({
  request,
  onConfirm,
  onOpenAutoFocus,
  onCloseAutoFocus,
}: {
  request: ReplaceAllRequest;
  onConfirm: () => void;
  onOpenAutoFocus: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const [stored, setStored] = useState<Partial<PageLoadedCounts>>({});
  useEffect(() => {
    let open = true;
    storedPageLoadedCounts().then(
      (counts) => open && setStored(counts),
      (error: unknown) => console.error('[ReplaceAllDialog] Stored reviews and scenarios could not be counted.', error),
    );
    return () => {
      open = false;
    };
  }, []);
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

  return (
    <AlertDialogContent onOpenAutoFocus={onOpenAutoFocus} onCloseAutoFocus={onCloseAutoFocus}>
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
              {ENTITIES.map(({ key, label }) => (
                <tr key={key}>
                  <th scope="row" className="font-normal">{label}</th>
                  <td className="text-right">{Math.max(current[key], stored[key as keyof PageLoadedCounts] ?? 0)}</td>
                  <td className="text-right">{added(request, key)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction
          className={request.destructive ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : undefined}
          onClick={onConfirm}
        >
          {request.confirmLabel}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
