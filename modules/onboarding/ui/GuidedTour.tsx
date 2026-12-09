'use client';

import { useCallback } from 'react';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { useStore } from '@/composition/store';

/**
 * Launches the PrismOS guided tour using driver.js.
 *
 * 5 steps:
 *   1. Dashboard KPI cards (element-targeted)
 *   2. Portfolio bubble chart (element-targeted)
 *   3. Pipeline grid (modal — different page)
 *   4. PRISM scoring reference (modal — different page)
 *   5. Methodology hub (modal — different page)
 *
 * On complete or skip: sets tourCompleted=true in settings store.
 */
export function useGuidedTour() {
  const completeTour = useStore((s) => s.completeTour);

  const startTour = useCallback(() => {
    const driverObj = driver({
      animate: true,
      overlayColor: '#0f172a',
      overlayOpacity: 0.6,
      stagePadding: 8,
      stageRadius: 8,
      allowClose: true,
      showProgress: true,
      progressText: '{{current}} of {{total}}',
      showButtons: ['next', 'previous', 'close'],
      nextBtnText: 'Next',
      prevBtnText: 'Back',
      doneBtnText: 'Finish',
      popoverClass: 'prismos-tour-popover',
      onCloseClick: () => {
        completeTour();
        driverObj.destroy();
      },
      onDestroyStarted: () => {
        if (driverObj.isLastStep()) {
          completeTour();
        }
        driverObj.destroy();
      },
      steps: [
        {
          element: '#tour-kpi-cards',
          popover: {
            title: 'Portfolio KPIs',
            description:
              'Your portfolio health at a glance — active projects, total ECV, average PRISM score, and pipeline kill rate. These update in real-time as you score projects and record gate decisions.',
            side: 'bottom',
            align: 'center',
          },
        },
        {
          element: '#tour-bubble-chart',
          popover: {
            title: 'Risk-Return Bubble Chart',
            description:
              'Each bubble is a project plotted by PRISM score (x-axis) vs. ECV (y-axis). Bubble size reflects resources remaining. Hover for details, or click to open the project.',
            side: 'top',
            align: 'center',
          },
        },
        {
          popover: {
            title: 'Pipeline Grid',
            description:
              'The Pipeline page shows all your projects in a sortable, filterable table. Sort by ECV, PRISM score, stage, or status to find what matters. Navigate there from the sidebar.',
            side: 'over',
            align: 'center',
            onNextClick: () => {
              driverObj.moveNext();
            },
          },
        },
        {
          popover: {
            title: 'PRISM Scoring',
            description:
              "Cooper's PRISM model evaluates projects across 7 criteria and 20 sub-factors. Open any project to score it using discrete 1-10 buttons — the system calculates the probability of success (Ps) automatically.",
            side: 'over',
            align: 'center',
            onNextClick: () => {
              driverObj.moveNext();
            },
          },
        },
        {
          popover: {
            title: 'Methodology Hub',
            description:
              'The Methodology Hub explains every framework behind PrismOS — PRISM, ECV, Strategic Buckets, Gates with Teeth, and more. Each page includes the theory, formula, and a link to try it. Find it in the sidebar.',
            side: 'over',
            align: 'center',
          },
        },
      ],
    });

    driverObj.drive();
  }, [completeTour]);

  return { startTour };
}
