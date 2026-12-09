/**
 * The sample data sets. The first one seeds a new browser; Settings > Data
 * Management loads any of them.
 */

import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { DEMO_IDEAS, DEMO_PORTFOLIO, DEMO_PROJECTS } from './demo-portfolio';
import { MATERIALS_IDEAS, MATERIALS_PORTFOLIO, MATERIALS_PROJECTS } from './demo-materials';

export interface DemoSet {
  id: 'materials' | 'cooper';
  label: string;
  projects: PrismProject[];
  ideas: IdeaModel[];
  portfolio: Portfolio;
}

export const DEMO_SETS: readonly [DemoSet, ...DemoSet[]] = [
  {
    id: 'materials',
    label: 'Specialty Materials',
    projects: MATERIALS_PROJECTS,
    ideas: MATERIALS_IDEAS,
    portfolio: MATERIALS_PORTFOLIO,
  },
  {
    id: 'cooper',
    label: 'Cooper Case Studies',
    projects: DEMO_PROJECTS,
    ideas: DEMO_IDEAS,
    portfolio: DEMO_PORTFOLIO,
  },
];

/** The sample set this portfolio came from, if any (the sample-data banner names it). */
export function findDemoSet(portfolioId: string): DemoSet | undefined {
  return DEMO_SETS.find((set) => set.portfolio.id === portfolioId);
}
