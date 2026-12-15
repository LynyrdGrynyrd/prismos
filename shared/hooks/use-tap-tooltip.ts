'use client';

import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';

/**
 * A Radix tooltip that a tap or a click opens as well as hover and focus (U-09). Radix closes a
 * tooltip on a trigger click and ignores touch, so the tooltip is controlled: a click or tap opens
 * it and keeps it open, a second tap closes it, and a keyboard click always opens it.
 * Spread `root` on `Tooltip` and `trigger` on the button inside `TooltipTrigger asChild`.
 */
export function useTapTooltip() {
  const [open, setOpen] = useState(false);
  // Whether a touch began on an open tooltip: Radix closes it on pointer down, and the tap leaves it closed.
  const tapClosed = useRef(false);
  return {
    root: { open, onOpenChange: setOpen },
    trigger: {
      onPointerDown: (event: PointerEvent) => {
        tapClosed.current = event.pointerType === 'touch' && open;
      },
      onClick: (event: MouseEvent) => {
        event.preventDefault();
        // A keyboard click (detail 0) has no pointer down of its own: it always opens.
        setOpen(!(event.detail > 0 && tapClosed.current));
        tapClosed.current = false;
      },
    },
  };
}
