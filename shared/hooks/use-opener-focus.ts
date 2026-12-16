'use client';

import { useRef } from 'react';
import { focusPageHeading } from '@/shared/lib/focus';

/**
 * Focus for a dialog opened from a plain button, not a DialogTrigger: Radix would return focus to
 * <body> (B-09, B-10, C-04). Spread the handlers on DialogContent. On close, focus goes back to the
 * control that opened the dialog; if that control is gone, to the page heading when asked, else
 * where Radix puts it. `opener` is the control, for a caller that needs it too.
 */
export function useOpenerFocus({ fallbackToHeading = false }: { fallbackToHeading?: boolean } = {}) {
  const opener = useRef<HTMLElement | null>(null);
  const focusHandlers = {
    onOpenAutoFocus: () => {
      // Runs before the dialog moves focus, so this is still the control that opened it.
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
    onCloseAutoFocus: (event: Event) => {
      if (opener.current?.isConnected) {
        event.preventDefault();
        opener.current.focus();
      } else if (fallbackToHeading) {
        event.preventDefault();
        focusPageHeading();
      }
    },
  };
  return { opener, focusHandlers };
}
