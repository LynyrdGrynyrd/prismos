import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject } from '@/modules/projects/model';
import { TtmTimelineBar } from '../TtmTimelineBar';

const show = (dates: Partial<PrismProject>) => render(<TtmTimelineBar project={makeProject({ createdAt: '2024-01-01T09:00:00.000Z', ...dates })} />).container;

describe('TtmTimelineBar', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2025-12-01T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts the months from the start toward the target launch', async () => {
    const container = show({ targetLaunchDate: '2026-08-01' });
    expect(container).toHaveTextContent(/^23 months of 31 months to launch$/);
    expect(screen.getByRole('progressbar', { name: 'Time to market' })).toHaveAttribute('aria-valuetext', '23 months of 31 months to launch');
    vi.useRealTimers();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('counts from the start date someone entered, not the day the project was added', () => {
    expect(show({ createdAt: '2025-11-30T09:00:00Z', startDate: '2024-12-01', targetLaunchDate: '2026-12-01' })).toHaveTextContent('12 months of 24 months to launch');
  });

  it('says how long ago a missed target was, with an icon', () => {
    const container = show({ targetLaunchDate: '2025-06-01' });
    expect(screen.getByText('Target launch passed 6 months ago').querySelector('svg')).not.toBeNull();
    expect(container.textContent).not.toMatch(/-|\d+d/);
  });

  it.each([
    ['late', { actualLaunchDate: '2025-06-01', targetLaunchDate: '2025-04-01' }, 'Launched in 17 months, 2 months late'],
    ['early', { actualLaunchDate: '2025-03-20', targetLaunchDate: '2025-04-01' }, 'Launched in 15 months, under a month early'],
    ['on the day', { actualLaunchDate: '2025-04-01', targetLaunchDate: '2025-04-01' }, 'Launched in 15 months'],
    // Entered after it had launched, with no start date: the time it took is not known, and never below zero.
    ['before the start', { createdAt: '2025-11-30T09:00:00Z', actualLaunchDate: '2025-04-01', targetLaunchDate: '2025-02-01' }, 'Launched, 2 months late'],
  ])('says a launch %s in words', (_when, dates, text) => {
    expect(show(dates).textContent).toBe(text);
  });

  it('shows nothing without a launch date, or with a target before the start', () => {
    expect(show({})).toBeEmptyDOMElement();
    expect(show({ targetLaunchDate: '2023-06-01' })).toBeEmptyDOMElement();
  });
});
