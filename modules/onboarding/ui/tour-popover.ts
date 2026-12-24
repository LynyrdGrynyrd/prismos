import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import './tour-popover.css';
import type { TourStep } from './GuidedTour';

/** Lights up one target with its step beside it. Loaded with the tour, so no page carries driver.js. */
export function showTourStep({
  element,
  steps,
  index,
  onNext,
  onBack,
  onClose,
}: {
  element: HTMLElement;
  steps: readonly TourStep[];
  index: number;
  onNext: () => void;
  onBack: () => void;
  onClose: () => void;
}): { destroy: () => void } {
  const tour = driver({
    animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    overlayColor: '#0f172a',
    overlayOpacity: 0.6,
    stagePadding: 8,
    stageRadius: 8,
    // The step tells; it doesn't ask for a click on what it points at.
    disableActiveInteraction: true,
    showProgress: true,
    progressText: '{{current}} of {{total}}',
    nextBtnText: 'Next',
    prevBtnText: 'Back',
    doneBtnText: 'Finish',
    popoverClass: 'tour-popover',
    // driver.js titles its popover with a <header>, a second banner landmark on the page: it is the
    // dialog's heading.
    onPopoverRender: (popover) => {
      popover.title.setAttribute('role', 'heading');
      popover.title.setAttribute('aria-level', '2');
      // It would focus its first button, Close; Enter should go on.
      setTimeout(() => popover.nextButton.focus());
    },
    onNextClick: onNext,
    onPrevClick: onBack,
    onCloseClick: onClose,
    // Escape and a click outside.
    onDestroyStarted: onClose,
    // Only this step's target is on this page; the others are there for the count.
    steps: steps.map(({ title, text }, i) => ({
      ...(i === index && { element }),
      popover: { title, description: text },
    })),
  });
  tour.drive(index);
  return tour;
}
