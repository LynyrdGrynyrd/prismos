import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

/** The room a card has on a printed A4 page, px; Letter has 22 more. A chart drawn for it prints whole on both. */
export const PAPER_WIDTH = 664;

let betweenPrintEvents = false;

function subscribe(onChange: () => void) {
  const media = matchMedia('print');
  const start = () => {
    betweenPrintEvents = true;
    flushSync(onChange);
  };
  const end = () => {
    betweenPrintEvents = false;
    flushSync(onChange);
  };
  const follow = () => flushSync(onChange);
  window.addEventListener('beforeprint', start);
  window.addEventListener('afterprint', end);
  media.addEventListener('change', follow);
  return () => {
    window.removeEventListener('beforeprint', start);
    window.removeEventListener('afterprint', end);
    media.removeEventListener('change', follow);
  };
}

/**
 * Whether the page is printing, known from `beforeprint` on: Chrome counts the pages after that event
 * and before a chart hears of its new width, so a chart that grows on hearing it pushes what follows
 * onto a page that never prints. A chart whose size follows its width draws for `PAPER_WIDTH` while
 * this is true.
 */
export function usePrinting(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => betweenPrintEvents || matchMedia('print').matches,
    () => false,
  );
}
