import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { PRISM_CRITERIA } from '@/modules/prism/model';
import type { PrismProject } from '@/modules/projects/model';

const nav = vi.hoisted(() => ({ pathname: '/dashboard', params: new URLSearchParams(), push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => nav.params,
  useRouter: () => nav,
}));
const store = vi.hoisted(() => ({ state: { isHydrated: true, prismProjects: [] as Partial<PrismProject>[] } }));
vi.mock('@/composition/store', () => ({
  useStore: Object.assign((selector: (s: typeof store.state) => unknown) => selector(store.state), { getState: () => store.state }),
}));
const toast = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast }));
const popover = vi.hoisted(() => ({ show: vi.fn(), destroy: vi.fn() }));
vi.mock('../tour-popover', () => ({
  showTourStep: (options: unknown) => {
    popover.show(options);
    return { destroy: popover.destroy };
  },
}));

import { FLAGSHIP_ID } from '../flagship';
import { GuidedTour, startTour, TOUR_STEPS } from '../GuidedTour';

const HOME = `/pipeline/${FLAGSHIP_ID}`;

function at(pathname: string, search: string) {
  nav.pathname = pathname;
  nav.params = new URLSearchParams(search);
}

/** Puts a step's target on the page; jsdom lays nothing out, so it says it has a box. */
function target(name: string) {
  const element = document.createElement('div');
  element.dataset['tour'] = name;
  element.getClientRects = () => [new DOMRect()] as unknown as DOMRectList;
  document.body.append(element);
  return element;
}

const shown = () => popover.show.mock.calls.at(-1)?.[0];

describe('the guided tour', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.state = { isHydrated: true, prismProjects: MATERIALS_PROJECTS };
  });
  afterEach(() => {
    vi.useRealTimers();
    document.querySelectorAll('[data-tour], h1').forEach((element) => element.remove());
  });

  it('follows the job in three to five steps: the numbers, the score, the decision, the printed page', () => {
    expect(TOUR_STEPS.map(({ page, target: name }) => [page, name])).toEqual([
      ['', 'ecv'],
      ['/prism', 'prism-score'],
      ['', 'gate-reviews'],
      ['/one-pager', 'print'],
    ]);
    const questions = PRISM_CRITERIA.reduce((sum, c) => sum + c.subFactors.length, 0);
    expect(TOUR_STEPS[1]?.text).toContain(`${questions} questions`);
  });

  it('starts from the strip as the sidebar link does', () => {
    startTour();
    expect(window.location.pathname + window.location.search).toBe('/dashboard?tour');
    window.history.replaceState(null, '', '/');
  });

  it('opens the sample flagship project, not a page about the app', () => {
    at('/dashboard', 'tour');
    render(<GuidedTour />);
    expect(nav.replace).toHaveBeenCalledWith(`${HOME}?tour=1`);
  });

  it('walks a project of the user when the sample is gone, never an AI-adoption one or a killed one', () => {
    const [first] = MATERIALS_PROJECTS;
    store.state.prismProjects = [
      { ...first!, id: 'ai', trackType: 'ai-adoption' },
      { ...first!, id: 'dead', status: 'killed' },
      { ...first!, id: 'mine' },
    ];
    at('/dashboard', 'tour');
    render(<GuidedTour />);
    expect(nav.replace).toHaveBeenCalledWith('/pipeline/mine?tour=1');
  });

  it('says what it needs when there is no project to walk', () => {
    store.state.prismProjects = [];
    at('/dashboard', 'tour');
    render(<GuidedTour />);
    expect(toast).toHaveBeenCalledWith('The tour walks through a project. Load the sample data or add a project first.');
    expect(nav.replace).toHaveBeenCalledWith('/dashboard', { scroll: false });
  });

  it('waits for the stored data', () => {
    store.state.isHydrated = false;
    at('/dashboard', 'tour');
    render(<GuidedTour />);
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it('points at the target once it is on the page, and moves by address so Back works', async () => {
    at(HOME, 'tour=1');
    render(<GuidedTour />);
    const ecv = target('ecv');
    await waitFor(() => expect(popover.show).toHaveBeenCalledOnce());
    expect(shown()).toMatchObject({ element: ecv, index: 0 });
    shown().onNext();
    expect(nav.push).toHaveBeenCalledWith(`${HOME}/prism?tour=2`);
  });

  it('skips a step whose target is not there', async () => {
    vi.useFakeTimers();
    at(HOME, 'tour=3');
    render(<GuidedTour />);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(popover.show).not.toHaveBeenCalled();
    expect(nav.replace).toHaveBeenCalledWith(`${HOME}/one-pager?tour=4`);
  });

  it('ends after the last step, on the page it is on, with focus on the heading', async () => {
    const heading = document.createElement('h1');
    document.body.append(heading);
    at(`${HOME}/one-pager`, 'tour=4');
    target('print');
    render(<GuidedTour />);
    await waitFor(() => expect(popover.show).toHaveBeenCalledOnce());
    shown().onNext();
    expect(popover.destroy).toHaveBeenCalled();
    expect(nav.replace).toHaveBeenCalledWith(`${HOME}/one-pager`, { scroll: false });
    expect(document.activeElement).toBe(heading);
  });

  it('takes the popover away when the page does', async () => {
    at(HOME, 'tour=1');
    target('ecv');
    const { unmount } = render(<GuidedTour />);
    await waitFor(() => expect(popover.show).toHaveBeenCalledOnce());
    unmount();
    expect(popover.destroy).toHaveBeenCalledOnce();
  });

  it('does nothing without ?tour', () => {
    at('/dashboard', '');
    render(<GuidedTour />);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(popover.show).not.toHaveBeenCalled();
  });
});
