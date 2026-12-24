import { DEMO_PORTFOLIO_ID } from '@/modules/portfolio/model';

interface DemoSetEntry {
  id: 'materials' | 'cooper';
  label: string;
  portfolioId: string;
  projectIds: readonly string[];
  objectiveIds: readonly string[];
}

/**
 * Each demo set's id, label and the ids of its portfolio, projects and objectives, without its
 * records, for code that only names a set. The records (about 100 KB) load on demand from
 * demo-sets.ts; a test keeps the two in step.
 */
export const DEMO_SET_INDEX: readonly DemoSetEntry[] = [
  {
    id: 'materials',
    label: 'Specialty Materials',
    portfolioId: 'demo-portfolio-materials',
    projectIds: [
      'proj-pcr-color-concentrate',
      'proj-hffr-pa6',
      'proj-antimicrobial-mb',
      'proj-bio-tpe',
      'proj-long-glass-pp',
      'proj-laser-mark',
      'proj-chem-recycled-pe',
      'proj-strain-pigment',
      'proj-uv-stabilizer',
      'proj-low-voc-interior',
      'proj-ai-formulation',
    ],
    objectiveIds: ['okr-circular', 'okr-electrify', 'okr-healthcare', 'okr-speed'],
  },
  {
    id: 'cooper',
    label: 'Cooper Case Studies',
    portfolioId: DEMO_PORTFOLIO_ID,
    projectIds: [
      'proj-robo-crop',
      'proj-robo-picker',
      'proj-thermal-shield',
      'proj-novabind',
      'proj-flexseal-360',
      'proj-synflow-valve',
      'proj-cleanburn',
      'proj-quietflow',
    ],
    objectiveIds: [],
  },
];

/** The sample set this portfolio record came from, if any. */
export function findDemoSet(portfolioId: string): DemoSetEntry | undefined {
  return DEMO_SET_INDEX.find((set) => set.portfolioId === portfolioId);
}

/**
 * The sample set on screen, if any (the sample-data banner names it): the portfolio came from one
 * and still holds a project of it. Someone's own projects in what began as a sample are not sample data.
 */
export function shownDemoSet(portfolioId: string | undefined, projects: readonly { id: string }[]): DemoSetEntry | undefined {
  const set = portfolioId === undefined ? undefined : findDemoSet(portfolioId);
  return set && projects.some((project) => set.projectIds.includes(project.id)) ? set : undefined;
}
