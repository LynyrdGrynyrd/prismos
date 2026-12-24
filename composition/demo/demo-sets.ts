/**
 * The sample data sets. The first one seeds a new browser; Settings > Data
 * Management loads any of them. Load this module on demand: demo-set-index.ts
 * names the sets without their records.
 */

import { DEMO_GATE_REVIEWS, DEMO_IDEAS, DEMO_PORTFOLIO, DEMO_PROJECTS } from './demo-portfolio';
import { MATERIALS_SET, type DemoSet } from './materials-set';

export type { DemoSet };

export const DEMO_SETS: readonly [DemoSet, ...DemoSet[]] = [
  MATERIALS_SET,
  {
    id: 'cooper',
    label: 'Cooper Case Studies',
    projects: DEMO_PROJECTS,
    ideas: DEMO_IDEAS,
    portfolio: DEMO_PORTFOLIO,
    gateReviews: DEMO_GATE_REVIEWS,
    objectives: [],
    scorecards: [],
  },
];
