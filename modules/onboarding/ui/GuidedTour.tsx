'use client';

import { useCallback } from 'react';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { METHODOLOGY_FRAMEWORKS } from '@/modules/methodology/model';
import { CALCULATOR_IDS } from '@/modules/methodology/ui/calculators/CalculatorSection';
import { PRISM_CRITERIA, PS_PRISM_LABEL } from '@/modules/prism/model';
import { focusPageHeading } from '@/shared/lib/focus';

const SUB_FACTOR_COUNT = PRISM_CRITERIA.reduce((sum, c) => sum + c.subFactors.length, 0);
const CALCULATOR_COUNT = METHODOLOGY_FRAMEWORKS.filter((f) => CALCULATOR_IDS.has(f.id)).length;

/**
 * Launches the PrismOS guided tour using driver.js.
 *
 * 6 steps:
 *   1. Dashboard KPI cards (element-targeted)
 *   2. Portfolio Map (element-targeted)
 *   3-6. Pipeline, PRISM scoring, gate one-pager and review pack, methodology
 *        (modal — other pages)
 *
 * Once closed, focus returns to the element that started the tour, or to the
 * page heading when that element is gone.
 */
export function useGuidedTour() {
  const startTour = useCallback(({ currentTarget: starter }: { currentTarget: HTMLElement }) => {
    // The map step says what the reader can do with what is on screen (A-36): a touch screen
    // has no hover, and a map with no bubbles has none to point at.
    const touch = window.matchMedia('(hover: none)').matches;
    const map = document.getElementById('tour-bubble-chart');
    const mapIsEmpty = map !== null && map.querySelector('a') === null;
    let mapText = `Each bubble is a project: ${PS_PRISM_LABEL} across, ECV up, and resources remaining as its area. ${
      touch ? 'Tap one to open the project.' : 'Hover for details, or click to open the project.'
    }`;
    if (mapIsEmpty) {
      mapText = `A project with a PRISM score and an ECV appears here as a bubble: ${PS_PRISM_LABEL} across, ECV up, and resources remaining as its area.`;
    }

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
      // driver.js titles its popover with a <header>, a second banner landmark on the page: it is
      // the dialog's heading (A-36).
      onPopoverRender: (popover) => {
        popover.title.setAttribute('role', 'heading');
        popover.title.setAttribute('aria-level', '2');
      },
      onCloseClick: () => close(),
      onDestroyStarted: () => close(),
      steps: [
        {
          element: '#tour-kpi-cards',
          popover: {
            title: 'Portfolio KPIs',
            description:
              `Active projects, total pipeline value, average ${PS_PRISM_LABEL}, high-risk projects (Ps under 40%) and pending ideas. They update as you score projects and record gate decisions.`,
            side: 'bottom',
            align: 'center',
          },
        },
        {
          element: '#tour-bubble-chart',
          popover: {
            title: 'Portfolio Map',
            description: mapText,
            side: 'top',
            align: 'center',
          },
        },
        {
          popover: {
            title: 'Pipeline',
            description:
              'Every project in one table. Sort any column by click or keyboard, filter by stage, type or status, or switch to Portfolio on a Page.',
            side: 'over',
            align: 'center',
          },
        },
        {
          popover: {
            title: 'PRISM Scoring',
            description:
              `Cooper's PRISM rates ${PRISM_CRITERIA.length} criteria (${SUB_FACTOR_COUNT} sub-factors) on 1-10 buttons. The score and its Ps appear once all ${PRISM_CRITERIA.length} are scored; Ps is an approximation from published validation data.`,
            side: 'over',
            align: 'center',
          },
        },
        {
          popover: {
            title: 'Gate One-Pager and Review Pack',
            description:
              'Each project prints a one-page gate brief; the Portfolio page prints a review pack ranked by productivity index (ECV ÷ resources remaining).',
            side: 'over',
            align: 'center',
          },
        },
        {
          popover: {
            title: 'Methodology',
            description: `${METHODOLOGY_FRAMEWORKS.length} frameworks with formulas and sources; ${CALCULATOR_COUNT} have a calculator.`,
            side: 'over',
            align: 'center',
          },
        },
      ],
    });

    // driver.js refocuses what had focus at the last step change, often a popover
    // button it has just removed, so the starter is focused after it. If the
    // starter has left the page by then, the page heading takes focus once React
    // has rendered.
    function close() {
      driverObj.destroy();
      starter.focus();
      setTimeout(() => {
        // Gone, or never focusable (the page heading that a tour opened by link starts from).
        if (!starter.isConnected || document.activeElement !== starter) focusPageHeading();
      });
    }

    // On a phone the cards fill most of the screen, and driver.js centers them, leaving the first
    // step's popover no room: start them at the top, so it fits below them (A-36).
    if (window.matchMedia('(max-width: 639px)').matches) {
      document.getElementById('tour-kpi-cards')?.scrollIntoView({ block: 'start' });
    }
    driverObj.drive();
  }, []);

  return { startTour };
}
