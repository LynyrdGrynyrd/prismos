/**
 * The sample data sets. The first one seeds a new browser; Settings > Data
 * Management loads any of them. Load this module on demand: demo-set-index.ts
 * names the sets without their records.
 */

import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { Objective, ScorecardRecord } from '@/modules/strategy/model';
import { DEMO_GATE_REVIEWS, DEMO_IDEAS, DEMO_PORTFOLIO, DEMO_PROJECTS } from './demo-portfolio';
import {
  MATERIALS_GATE_REVIEWS,
  MATERIALS_IDEAS,
  MATERIALS_OBJECTIVES,
  MATERIALS_PORTFOLIO,
  MATERIALS_PROJECTS,
  MATERIALS_SCORECARDS,
} from './demo-materials';

export interface DemoSet {
  id: 'materials' | 'cooper';
  label: string;
  projects: PrismProject[];
  ideas: IdeaModel[];
  portfolio: Portfolio;
  gateReviews: GateReviewRecord[];
  objectives: Objective[];
  scorecards: ScorecardRecord[];
}

export const DEMO_SETS: readonly [DemoSet, ...DemoSet[]] = [
  {
    id: 'materials',
    label: 'Specialty Materials',
    projects: MATERIALS_PROJECTS,
    ideas: MATERIALS_IDEAS,
    portfolio: MATERIALS_PORTFOLIO,
    gateReviews: MATERIALS_GATE_REVIEWS,
    objectives: MATERIALS_OBJECTIVES,
    scorecards: MATERIALS_SCORECARDS,
  },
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
