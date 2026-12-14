import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { replace, startTour, params } = vi.hoisted(() => ({
  replace: vi.fn(),
  startTour: vi.fn(),
  params: { value: new URLSearchParams() },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => params.value,
}));
vi.mock('../GuidedTour', () => ({ useGuidedTour: () => ({ startTour }) }));

import { TourFromLink } from '../TourFromLink';

// A-06: the sidebar's Take a Tour opens /dashboard?tour from any page; the dashboard starts the tour.
describe('TourFromLink', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    params.value = new URLSearchParams();
  });

  it('starts the tour once when the dashboard opens with ?tour, and drops it from the address', () => {
    params.value = new URLSearchParams('tour');
    render(
      <>
        <h1>Portfolio Dashboard</h1>
        <TourFromLink />
      </>,
    );
    expect(startTour).toHaveBeenCalledTimes(1);
    expect(startTour.mock.calls[0]?.[0].currentTarget).toBe(document.querySelector('h1'));
    expect(replace).toHaveBeenCalledWith('/dashboard', { scroll: false });
  });

  it('does nothing without it', () => {
    render(<TourFromLink />);
    expect(startTour).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});
