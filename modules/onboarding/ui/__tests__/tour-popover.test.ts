import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/dom';
import { TOUR_STEPS } from '../GuidedTour';
import { showTourStep } from '../tour-popover';

const wait = () => new Promise((resolve) => setTimeout(resolve, 50));

describe('showTourStep', () => {
  let tour: { destroy: () => void } | undefined;
  afterEach(() => {
    tour?.destroy();
    document.body.replaceChildren();
  });

  async function show(index: number) {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const element = document.createElement('div');
    element.scrollIntoView = vi.fn();
    document.body.append(element);
    const handlers = { onNext: vi.fn(), onBack: vi.fn(), onClose: vi.fn() };
    tour = showTourStep({ element, steps: TOUR_STEPS, index, ...handlers });
    await wait();
    return { element, handlers };
  }

  it('is a dialog headed by the step title, saying which step of how many', async () => {
    await show(1);
    const dialog = screen.getByRole('dialog', { name: 'Its PRISM score' });
    expect(dialog).toHaveAccessibleDescription(TOUR_STEPS[1]!.text);
    expect(dialog).toHaveClass('tour-popover');
    expect(screen.getByRole('heading', { level: 2, name: 'Its PRISM score' })).toBeInTheDocument();
    expect(screen.queryByRole('banner')).toBeNull();
    expect(dialog).toHaveTextContent(`2 of ${TOUR_STEPS.length}`);
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
  });

  it('hands Next, Back and Close to the tour', async () => {
    const { handlers } = await show(1);
    screen.getByRole('button', { name: 'Next' }).click();
    screen.getByRole('button', { name: 'Back' }).click();
    screen.getByRole('button', { name: 'Close' }).click();
    expect([handlers.onNext, handlers.onBack, handlers.onClose].map((h) => h.mock.calls.length)).toEqual([1, 1, 1]);
  });

  it('closes on Escape', async () => {
    const { handlers } = await show(0);
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    expect(handlers.onClose).toHaveBeenCalledOnce();
  });

  it('starts with no way back and ends with Finish', async () => {
    await show(0);
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    tour?.destroy();
    await show(TOUR_STEPS.length - 1);
    expect(screen.getByRole('button', { name: 'Finish' })).toBeInTheDocument();
  });
});
