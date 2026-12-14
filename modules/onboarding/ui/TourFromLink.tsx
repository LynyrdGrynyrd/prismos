'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useGuidedTour } from './GuidedTour';

/**
 * Starts the guided tour when the dashboard opens with `?tour`, which the sidebar's Take a Tour
 * links to from every page (A-06), and drops the parameter so a reload does not start it again.
 */
export function TourFromLink() {
  const requested = useSearchParams().has('tour');
  const router = useRouter();
  const { startTour } = useGuidedTour();

  useEffect(() => {
    if (!requested) return;
    router.replace('/dashboard', { scroll: false });
    // Closing the tour returns focus to the page heading.
    startTour({ currentTarget: document.querySelector('h1') ?? document.body });
  }, [requested, router, startTour]);

  return null;
}
