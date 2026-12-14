import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Mock driver.js
const mockDrive = vi.fn();
const mockDestroy = vi.fn();
const mockIsLastStep = vi.fn(() => true);

vi.mock('driver.js', () => ({
  driver: vi.fn(() => ({
    drive: mockDrive,
    destroy: mockDestroy,
    isLastStep: mockIsLastStep,
    moveNext: vi.fn(),
    movePrevious: vi.fn(),
  })),
}));

vi.mock('driver.js/dist/driver.css', () => ({}));

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

import { driver } from 'driver.js';
import { METHODOLOGY_FRAMEWORKS } from '@/modules/methodology/model';
import { CALCULATOR_IDS } from '@/modules/methodology/ui/calculators/CalculatorSection';
import { PRISM_CRITERIA } from '@/modules/prism/model';
import { useGuidedTour } from '../GuidedTour';

const starter = () => ({ currentTarget: document.createElement('button') });

describe('useGuidedTour', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns a startTour function', () => {
    const { result } = renderHook(() => useGuidedTour());
    expect(typeof result.current.startTour).toBe('function');
  });

  it('calls driver.drive() when startTour is invoked', () => {
    const { result } = renderHook(() => useGuidedTour());
    act(() => {
      result.current.startTour(starter());
    });
    expect(mockDrive).toHaveBeenCalledOnce();
  });

  it('describes the dashboard tiles and the map as they appear', () => {
    const { result } = renderHook(() => useGuidedTour());
    act(() => {
      result.current.startTour(starter());
    });
    const steps = vi.mocked(driver).mock.calls[0]?.[0]?.steps ?? [];
    const text = (title: string) => steps.find((s) => s.popover?.title === title)?.popover?.description;
    expect(text('Portfolio KPIs')).toBe(
      'Active projects, total pipeline value, average Ps (PRISM estimate), high-risk projects (Ps under 40%) and pending ideas. They update as you score projects and record gate decisions.',
    );
    expect(text('Portfolio Map')).toBe(
      'Each bubble is a project: Ps (PRISM estimate) across, ECV up, and resources remaining as its area. Hover for details, or click to open the project.',
    );
  });

  it('makes the popover title the dialog heading, not a second banner landmark (A-36)', () => {
    const { result } = renderHook(() => useGuidedTour());
    act(() => {
      result.current.startTour(starter());
    });
    const onPopoverRender = vi.mocked(driver).mock.calls[0]?.[0]?.onPopoverRender;
    const title = document.createElement('header');
    onPopoverRender?.({ title } as never, {} as never);
    expect(title).toHaveAttribute('role', 'heading');
    expect(title).toHaveAttribute('aria-level', '2');
  });

  it('tells a touch screen to tap a bubble, not hover it (A-36)', () => {
    const matchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query === '(hover: none)' })) as typeof window.matchMedia;
    try {
      const { result } = renderHook(() => useGuidedTour());
      act(() => {
        result.current.startTour(starter());
      });
      const steps = vi.mocked(driver).mock.calls[0]?.[0]?.steps ?? [];
      expect(steps[1]?.popover?.description).toBe(
        'Each bubble is a project: Ps (PRISM estimate) across, ECV up, and resources remaining as its area. Tap one to open the project.',
      );
    } finally {
      window.matchMedia = matchMedia;
    }
  });

  it('on a phone, starts the KPI cards at the top so the first popover fits below them (A-36)', () => {
    const matchMedia = window.matchMedia;
    const cards = document.createElement('div');
    cards.id = 'tour-kpi-cards';
    const scrolled = vi.fn();
    cards.scrollIntoView = scrolled;
    document.body.appendChild(cards);
    try {
      for (const phone of [true, false]) {
        window.matchMedia = ((query: string) => ({ matches: phone && query === '(max-width: 639px)' })) as typeof window.matchMedia;
        scrolled.mockClear();
        const { result } = renderHook(() => useGuidedTour());
        act(() => {
          result.current.startTour(starter());
        });
        expect(scrolled.mock.calls).toEqual(phone ? [[{ block: 'start' }]] : []);
      }
    } finally {
      window.matchMedia = matchMedia;
      cards.remove();
    }
  });

  it('describes an empty map as one waiting for scored projects (A-36)', () => {
    const map = document.createElement('div');
    map.id = 'tour-bubble-chart';
    document.body.appendChild(map);
    try {
      const { result } = renderHook(() => useGuidedTour());
      act(() => {
        result.current.startTour(starter());
      });
      const steps = vi.mocked(driver).mock.calls[0]?.[0]?.steps ?? [];
      expect(steps[1]?.popover?.description).toBe(
        'A project with a PRISM score and an ECV appears here as a bubble: Ps (PRISM estimate) across, ECV up, and resources remaining as its area.',
      );
    } finally {
      map.remove();
    }
  });

  it('walks six steps, describing the pipeline, PRISM, the gate pages and the methodology as they are (U-14)', () => {
    const { result } = renderHook(() => useGuidedTour());
    act(() => {
      result.current.startTour(starter());
    });
    const steps = vi.mocked(driver).mock.calls[0]?.[0]?.steps ?? [];
    const subFactors = PRISM_CRITERIA.reduce((sum, c) => sum + c.subFactors.length, 0);
    const calculators = METHODOLOGY_FRAMEWORKS.filter((f) => CALCULATOR_IDS.has(f.id)).length;
    expect([PRISM_CRITERIA.length, subFactors, METHODOLOGY_FRAMEWORKS.length, calculators]).toEqual([7, 20, 13, 6]);
    expect(steps.slice(2).map((s) => [s.popover?.title, s.popover?.description])).toEqual([
      ['Pipeline', 'Every project in one table. Sort any column by click or keyboard, filter by stage, type or status, or switch to Portfolio on a Page.'],
      ['PRISM Scoring', `Cooper's PRISM rates ${PRISM_CRITERIA.length} criteria (${subFactors} sub-factors) on 1-10 buttons. The score and its Ps appear once all ${PRISM_CRITERIA.length} are scored; Ps is an approximation from published validation data.`],
      ['Gate One-Pager and Review Pack', 'Each project prints a one-page gate brief; the Portfolio page prints a review pack ranked by productivity index (ECV ÷ resources remaining).'],
      ['Methodology', `${METHODOLOGY_FRAMEWORKS.length} frameworks with formulas and sources; ${calculators} have a calculator.`],
    ]);
  });

  it.each(['onDestroyStarted', 'onCloseClick'] as const)('returns focus to the button that started the tour after %s (U-14)', (hook) => {
    const button = document.createElement('button');
    document.body.append(button);
    const { result } = renderHook(() => useGuidedTour());
    act(() => {
      result.current.startTour({ currentTarget: button });
    });
    expect(document.activeElement).not.toBe(button);
    const config = vi.mocked(driver).mock.calls[0]?.[0];
    act(() => {
      config?.[hook]?.(undefined, {}, { config, state: {}, driver: vi.mocked(driver).mock.results[0]?.value });
    });
    expect(mockDestroy).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(button);
    button.remove();
  });

  it('hands focus to the page heading when the starter is gone once the tour closes (U-14)', async () => {
    const heading = document.createElement('h1');
    const button = document.createElement('button');
    document.body.append(heading, button);
    const { result } = renderHook(() => useGuidedTour());
    act(() => {
      result.current.startTour({ currentTarget: button });
    });
    const config = vi.mocked(driver).mock.calls[0]?.[0];
    act(() => {
      config?.onCloseClick?.(undefined, {}, { config, state: {}, driver: vi.mocked(driver).mock.results[0]?.value });
      button.remove();
    });
    await new Promise((resolve) => setTimeout(resolve));
    expect(document.activeElement).toBe(heading);
    heading.remove();
  });
});
