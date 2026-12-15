import { DEMO_PORTFOLIO_ID } from '@/modules/portfolio/model';
import type { PrismProject } from '@/modules/projects/model';

interface CreatePrismProjectFromIdeaOptions {
  projectId: string;
  title: string;
  description: string;
  submittedBy: string;
  tags?: string[];
  portfolioId?: string | undefined;
  /** The portfolio's default discount rate (0-1). */
  discountRate: number;
  createdAt?: string;
  trl?: number;
  canvasDescription?: string;
}

export function createPrismProjectFromIdea({
  projectId,
  title,
  description,
  submittedBy,
  tags,
  portfolioId,
  discountRate,
  createdAt = new Date().toISOString(),
  trl = 2,
  canvasDescription,
}: CreatePrismProjectFromIdeaOptions): PrismProject {
  const project: PrismProject = {
    id: projectId,
    portfolioId: portfolioId ?? DEMO_PORTFOLIO_ID,
    name: title.trim(),
    description: description.trim(),
    stage: 'discovery',
    gateNumber: 1,
    innovationType: 'incremental',
    status: 'active',
    trl,
    processVariant: 'full',
    trackType: 'commercial',
    sponsor: submittedBy,
    lead: submittedBy,
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    tags: tags ?? [],
    financials: {
      devCost: 0,
      commercializationCost: 0,
      validationCost: 0,
      feasibilityCost: 0,
      discountRate,
      cashFlows: [],
      probabilityFeasibilitySuccess: 0.7,
      probabilityDevelopmentSuccess: 0.7,
      probabilityValidationSuccess: 0.8,
      probabilityCommercialSuccess: 0.6,
      resourcesRemaining: 0,
      resourcesRemainingUnit: 'dollars',
      pv: 0,
      ecv: 0,
    },
    createdAt,
    updatedAt: createdAt,
  };

  if (canvasDescription) {
    project.canvas = { productDescription: canvasDescription.trim() };
  }

  return project;
}
