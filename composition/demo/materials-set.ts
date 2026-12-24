import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { Objective, ScorecardRecord } from '@/modules/strategy/model';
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

/** The set that seeds a new browser. Apart from the other set, so a first visit loads only this one. */
export const MATERIALS_SET: DemoSet = {
  id: 'materials',
  label: 'Specialty Materials',
  projects: MATERIALS_PROJECTS,
  ideas: MATERIALS_IDEAS,
  portfolio: MATERIALS_PORTFOLIO,
  gateReviews: MATERIALS_GATE_REVIEWS,
  objectives: MATERIALS_OBJECTIVES,
  scorecards: MATERIALS_SCORECARDS,
};
