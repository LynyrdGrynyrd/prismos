'use client';

import { useCallback } from 'react';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { useStore } from '@/composition/store';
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
 * On complete or skip: sets tourCompleted=true in settings store. Once closed,
 * focus returns to the element that started the tour, or to the page heading
 * when that element is gone.
 */
export function useGuidedTour() {
  const completeTour = useStore((s) => s.completeTour);

  const startTour = useCallback(({ currentTarget: starter }: { currentTarget: HTMLElement }) => {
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
        close();
      },
      onDestroyStarted: () => {
        if (driverObj.isLastStep()) {
          completeTour();
        }
        close();
      },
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
            description:
              `Each bubble is a project: ${PS_PRISM_LABEL} across, ECV up, and resources remaining as its area. Hover for details, or click to open the project.`,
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
            onNextClick: () => {
              driverObj.moveNext();
            },
          },
        },
        {
          popover: {
            title: 'PRISM Scoring',
            description:
              `Cooper's PRISM rates ${PRISM_CRITERIA.length} criteria (${SUB_FACTOR_COUNT} sub-factors) on 1-10 buttons. The score and its Ps appear once all ${PRISM_CRITERIA.length} are scored; Ps is an approximation from published validation data.`,
            side: 'over',
            align: 'center',
            onNextClick: () => {
              driverObj.moveNext();
            },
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
    // button it has just removed, so the starter is focused after it. Completing
    // the tour can unmount the starter (the dashboard hides its welcome card); the
    // page heading takes focus then, once React has rendered.
    function close() {
      driverObj.destroy();
      starter.focus();
      setTimeout(() => {
        if (!starter.isConnected) focusPageHeading();
      });
    }

    driverObj.drive();
  }, [completeTour]);

  return { startTour };
}
