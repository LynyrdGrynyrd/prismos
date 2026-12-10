'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

export function RouteFocusManager() {
  const pathname = usePathname();
  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) { isFirst.current = false; return; }
    const h1 = document.querySelector('h1');
    if (h1) {
      // Focusable until it loses focus: the browser blurs an element the moment it stops being focusable.
      h1.setAttribute('tabindex', '-1');
      h1.focus();
      if (document.activeElement === h1) h1.addEventListener('blur', () => h1.removeAttribute('tabindex'), { once: true });
      else h1.removeAttribute('tabindex');
    }
  }, [pathname]);

  return null;
}
