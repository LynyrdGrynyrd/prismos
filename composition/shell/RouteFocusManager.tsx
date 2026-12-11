'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { focusPageHeading } from '@/shared/lib/focus';

export function RouteFocusManager() {
  const pathname = usePathname();
  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) { isFirst.current = false; return; }
    focusPageHeading();
  }, [pathname]);

  return null;
}
