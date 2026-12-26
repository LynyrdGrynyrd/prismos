'use client';

import { useEffect } from 'react';

/**
 * Focuses a clicked button, as every browser but Safari does. There the focus stays on the page or the
 * dialog around it, so a dialog could not hand it back to its opener, and the arrow keys did nothing
 * after a click on a score.
 */
export function ClickFocus() {
  useEffect(() => {
    const onClick = ({ target }: MouseEvent) => {
      const button = target instanceof Element ? target.closest('button') : null;
      const active = document.activeElement;
      // Only from what is around the button, never out of an open menu or a field.
      if (button && active !== button && active?.contains(button)) button.focus({ preventScroll: true });
    };
    // Captured on the window, so it runs before the button's own handler reads what has the focus.
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, []);
  return null;
}
