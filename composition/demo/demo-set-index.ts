import { DEMO_PORTFOLIO_ID } from '@/modules/portfolio/model';

/**
 * Each demo set's id, label and portfolio, without its records, for code that only names a set.
 * The records (about 100 KB) load on demand from demo-sets.ts; a test keeps the two in step.
 */
export const DEMO_SET_INDEX = [
  { id: 'materials', label: 'Specialty Materials', portfolioId: 'demo-portfolio-materials' },
  { id: 'cooper', label: 'Cooper Case Studies', portfolioId: DEMO_PORTFOLIO_ID },
] as const;

/** The sample set this portfolio came from, if any (the sample-data banner names it). */
export function findDemoSet(portfolioId: string): (typeof DEMO_SET_INDEX)[number] | undefined {
  return DEMO_SET_INDEX.find((set) => set.portfolioId === portfolioId);
}
