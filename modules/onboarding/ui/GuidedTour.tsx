'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { isActiveProject, isProductProject, type PrismProject } from '@/modules/projects/model';
import { focusPageHeading } from '@/shared/lib/focus';
import { FLAGSHIP_ID } from './flagship';

export interface TourStep {
  /** The project page the step is on, after `/pipeline/[id]`. */
  page: '' | '/prism' | '/one-pager';
  /** The `data-tour` name of what the step points at. */
  target: string;
  title: string;
  text: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    page: '',
    target: 'ecv',
    title: 'What the project is worth',
    text: 'ECV is the expected commercial value: the average result, counting the chance that the project fails and the money still to be spent.',
  },
  {
    page: '/prism',
    target: 'prism-score',
    title: 'Its PRISM score',
    text: 'The team answers 20 questions, each from 1 to 10. Together they give a score out of 100 and an estimated chance of success.',
  },
  {
    page: '',
    target: 'gate-reviews',
    title: 'The gate decision',
    text: 'At the meeting, record go, conditional go, hold, recycle or kill, with the reason. The project moves to its next stage.',
  },
  {
    page: '/one-pager',
    target: 'print',
    title: 'The page for the room',
    text: 'Print this page for the gatekeepers before the meeting.',
  },
];

const START = '/dashboard?tour';
const TARGET_WAIT_MS = 5000;

/** Starts the tour from a button on the dashboard. Next follows the History API, so no router is needed. */
export function startTour(): void {
  window.history.pushState(null, '', START);
}

/** The sample flagship; without it, the first product project still under way. */
function tourProjectId(projects: readonly PrismProject[]): string | undefined {
  const project = projects.find((p) => p.id === FLAGSHIP_ID) ?? projects.find((p) => isProductProject(p) && isActiveProject(p));
  return project?.id;
}

/** The target once it is on the page and has a size, or null when it doesn't come. */
async function findTarget(name: string, signal: AbortSignal): Promise<HTMLElement | null> {
  for (let waited = 0; waited < TARGET_WAIT_MS && !signal.aborted; waited += 100) {
    const element = document.querySelector<HTMLElement>(`[data-tour="${name}"]`);
    if (element && element.getClientRects().length > 0) return element;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return null;
}

/**
 * The guided tour, on the real pages of one project. The address holds the step (`?tour=2`), so
 * Back, a reload and a link all work. It lives in the app shell, which stays while the pages change;
 * driver.js loads with the first step.
 */
export function GuidedTour() {
  const router = useRouter();
  const pathname = usePathname();
  const step = useSearchParams().get('tour');
  const isHydrated = useStore((s) => s.isHydrated);
  // Which way to go on when a step has to be skipped.
  const goingBack = useRef(false);

  useEffect(() => {
    if (step === null || !isHydrated) return;
    const leave = () => router.replace(pathname, { scroll: false });
    const projectId = /^\/pipeline\/([^/]+)/.exec(pathname)?.[1] ?? tourProjectId(useStore.getState().prismProjects);
    if (!projectId) {
      toast('The tour walks through a project. Load the sample data or add a project first.');
      leave();
      return;
    }
    const href = (index: number) => `/pipeline/${projectId}${TOUR_STEPS[index]?.page ?? ''}?tour=${index + 1}`;
    const index = Number(step) - 1;
    const current = TOUR_STEPS[index];
    if (!current || pathname !== `/pipeline/${projectId}${current.page}`) {
      router.replace(href(0));
      return;
    }

    const last = TOUR_STEPS.length - 1;
    const search = new AbortController();
    let popover: { destroy: () => void } | undefined;
    const close = () => {
      popover?.destroy();
      focusPageHeading();
      leave();
    };
    void findTarget(current.target, search.signal).then(async (element) => {
      if (search.signal.aborted) return;
      if (!element) {
        goingBack.current &&= index > 0;
        const next = index + (goingBack.current ? -1 : 1);
        if (next > last) leave();
        else router.replace(href(next));
        return;
      }
      const { showTourStep } = await import('./tour-popover');
      if (search.signal.aborted) return;
      popover = showTourStep({
        element,
        steps: TOUR_STEPS,
        index,
        onNext: () => {
          goingBack.current = false;
          if (index === last) close();
          else router.push(href(index + 1));
        },
        onBack: () => {
          goingBack.current = true;
          router.push(href(index - 1));
        },
        onClose: close,
      });
    });
    return () => {
      search.abort();
      popover?.destroy();
    };
  }, [step, pathname, isHydrated, router]);

  return null;
}
