import type { ImpactCategory, ImpactEntry } from '@/types/impact';

export const IMPACT_CATEGORY_LABELS: Record<ImpactCategory, string> = {
  'jobs-created': 'Jobs Created',
  'jobs-retained': 'Jobs Retained',
  'workforce-trained': 'Workforce Trained',
  'research-funding-attracted': 'Research Funding Attracted',
  'capital-invested': 'Capital Invested',
  'patents-filed': 'Patents Filed',
  'companies-formed': 'Companies Formed',
  'economic-impact': 'Economic Impact',
};

export const PERFORMANCE_TARGET_LABELS: Record<string, string> = {
  jobsCreated: 'Jobs Created',
  jobsCreatedTechHub: 'Jobs Created (Tech Hub)',
  workersTrainedSTEM: 'Workers Trained (STEM)',
  researchFundingAttracted: 'Research Funding Attracted',
  economicImpactAdded: 'Economic Impact Added',
  totalEconomicImpactTechHub: 'Total Economic Impact (Tech Hub)',
  privateInvestmentTarget: 'Private Investment',
  workforcePlacements: 'Workforce Placements',
  workforceEnrollments: 'Workforce Enrollments',
};

const DEFAULT_TARGET_MAP: Partial<Record<ImpactCategory, string[]>> = {
  'jobs-created': ['jobsCreated'],
  'workforce-trained': ['workersTrainedSTEM'],
  'research-funding-attracted': ['researchFundingAttracted'],
  'capital-invested': ['privateInvestmentTarget'],
  'economic-impact': ['economicImpactAdded'],
};

export function impactCategoryLabel(category: ImpactCategory) {
  return IMPACT_CATEGORY_LABELS[category];
}

export function impactTargetLabel(target: string) {
  return PERFORMANCE_TARGET_LABELS[target] ?? target.replace(/([A-Z])/g, ' $1').replace(/^./, (value) => value.toUpperCase());
}

export function aggregateImpactByTarget(entries: ImpactEntry[]) {
  return entries.reduce<Record<string, number>>((accumulator, entry) => {
    const targets = entry.federalTarget ? [entry.federalTarget] : (DEFAULT_TARGET_MAP[entry.category] ?? []);

    targets.forEach((target) => {
      accumulator[target] = (accumulator[target] ?? 0) + entry.value;
    });

    return accumulator;
  }, {});
}

export function aggregateImpactByCategory(entries: ImpactEntry[]) {
  return entries.reduce<Partial<Record<ImpactCategory, number>>>((accumulator, entry) => {
    accumulator[entry.category] = (accumulator[entry.category] ?? 0) + entry.value;
    return accumulator;
  }, {});
}
