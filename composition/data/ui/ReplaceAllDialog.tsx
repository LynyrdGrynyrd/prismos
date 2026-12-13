'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { replaceAll, type ReplaceAllOptions } from '@/composition/data/replace-all';
import type { ReplaceAllSnapshotInput } from '@/composition/data/replace-all-snapshot';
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

/** Asks before any replacement of all shared data. Cancel has the focus. */
export function ReplaceAllDialog({ request, onClose }: { request: ReplaceAllRequest | null; onClose: () => void }) {
  return (
    <AlertDialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && (
        <ReplaceAllDialogContent
          request={request}
          onConfirm={() => void applyReplaceAll(request)}
        />
      )}
    </AlertDialog>
  );
}

/** Reads the store only while the dialog is open. */
function ReplaceAllDialogContent({ request, onConfirm }: { request: ReplaceAllRequest; onConfirm: () => void }) {
  // These load only on the pages that show them, so load them here or their counts read 0. A
  // loaded one is not reloaded: that could drop an edit still being saved.
  useEffect(() => {
    const state = useStore.getState();
    void Promise.all([
      state.isGateReviewsHydrated || state.loadGateReviews(),
      state.isPostLaunchReviewsHydrated || state.loadPostLaunchReviews(),
      state.isScenariosHydrated || state.loadScenarios(),
    ]);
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
    <AlertDialogContent>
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
                  <td className="text-right">{current[key]}</td>
                  <td className="text-right">{added(request, key)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction onClick={onConfirm}>{request.confirmLabel}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
