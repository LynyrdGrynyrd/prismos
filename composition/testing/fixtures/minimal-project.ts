import type { PrismProject } from '@/modules/projects/model';

/** A Gate 3 project with the Robo-Picker financials; override any field. */
export function makeProject(overrides: Partial<PrismProject> = {}): PrismProject {
  return {
    id: 'proj-1',
    portfolioId: 'portfolio-1',
    name: 'Test Project',
    description: 'A test project',
    stage: 'development',
    gateNumber: 3,
    innovationType: 'adjacent',
    status: 'active',
    trl: 4,
    processVariant: 'full',
    trackType: 'commercial',
    sponsor: 'Jane Sponsor',
    lead: 'John Lead',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    financials: {
      devCost: 600000,
      commercializationCost: 500000,
      validationCost: 700000,
      feasibilityCost: 100000,
      discountRate: 0.05,
      cashFlows: [{ year: 0, amount: 8000000 }],
      probabilityFeasibilitySuccess: 0.8,
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.8,
      probabilityCommercialSuccess: 0.6,
      resourcesRemaining: 1800000,
      resourcesRemainingUnit: 'dollars',
      pv: 8000000,
      ecv: 1112500,
      productivityIndex: 1112500 / 1800000,
    },
    tags: ['hardware', 'robotics'],
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-15T00:00:00.000Z',
    ...overrides,
  };
}
