import type { ProjectFinancials } from '@/modules/financials/model';
import type { PrismProject } from './prism-project';

/** The four probabilities a new project starts with. */
export type NewProjectProbabilities = Pick<
  ProjectFinancials,
  'probabilityFeasibilitySuccess' | 'probabilityDevelopmentSuccess' | 'probabilityValidationSuccess' | 'probabilityCommercialSuccess'
>;

/** Even odds, for a project added by hand or a CSV row that leaves a probability blank. */
export const EVEN_PROBABILITIES: NewProjectProbabilities = {
  probabilityFeasibilitySuccess: 0.5,
  probabilityDevelopmentSuccess: 0.5,
  probabilityValidationSuccess: 0.5,
  probabilityCommercialSuccess: 0.5,
};

/** Whether the four chances are the ones a new project starts with and nobody has entered any. */
export function chancesUntouched(chances: NewProjectProbabilities & Pick<ProjectFinancials, 'probabilitiesSetAt'>): boolean {
  return (
    chances.probabilitiesSetAt === undefined &&
    Object.entries(EVEN_PROBABILITIES).every(([key, even]) => chances[key as keyof NewProjectProbabilities] === even)
  );
}

/** A new project's financials: no costs, cash flows or resources yet, at the portfolio's discount rate. */
export function newFinancials(discountRate: number, probabilities: NewProjectProbabilities): ProjectFinancials {
  return {
    devCost: 0,
    commercializationCost: 0,
    validationCost: 0,
    feasibilityCost: 0,
    discountRate,
    cashFlows: [],
    ...probabilities,
    resourcesRemaining: 0,
    resourcesRemainingUnit: 'dollars',
    pv: 0,
    ecv: 0,
  };
}

type RequiredFields = Pick<
  PrismProject,
  | 'id'
  | 'portfolioId'
  | 'name'
  | 'description'
  | 'stage'
  | 'gateNumber'
  | 'innovationType'
  | 'processVariant'
  | 'trackType'
  | 'sponsor'
  | 'lead'
  | 'financials'
>;

/**
 * A new project record: active, with no team beyond its lead, no stakeholders, evaluations or tags
 * unless given, created and updated `now`. The add-project form, a promoted idea and a CSV row
 * each pass what they know.
 */
export function newProject(fields: RequiredFields & Partial<Omit<PrismProject, keyof RequiredFields | 'createdAt' | 'updatedAt'>>, now: string): PrismProject {
  return {
    status: 'active',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    tags: [],
    ...fields,
    createdAt: now,
    updatedAt: now,
  };
}
