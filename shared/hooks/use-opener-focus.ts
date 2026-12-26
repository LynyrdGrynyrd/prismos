'use client';

import { useRef } from 'react';
import { focusPageHeading } from '@/shared/lib/focus';

/**
 * Focus for a dialog opened from a plain button, not a DialogTrigger: Radix would return focus to
 * <body>. Spread the handlers on DialogContent. On close, focus goes back to the
 * control that opened the dialog; if that control is gone, or never had the focus, to the page
 * heading when asked. `restoreFocus` does the same for a caller that needs it at another moment.
 */
export function useOpenerFocus({ fallbackToHeading = false }: { fallbackToHeading?: boolean } = {}) {
  const opener = useRef<HTMLElement | null>(null);
  const restoreFocus = () => {
    if (opener.current?.isConnected) opener.current.focus();
    else if (fallbackToHeading) focusPageHeading();
  };
  const focusHandlers = {
    onOpenAutoFocus: () => {
      // Runs before the dialog moves focus, so this is still the control that opened it. <body> has the
      // focus when nothing does, and would take it back without a word.
      const active = document.activeElement;
      opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      restoreFocus();
    },
  };
  return { restoreFocus, focusHandlers };
}
