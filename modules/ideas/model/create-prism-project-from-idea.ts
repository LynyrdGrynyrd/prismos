import { newFinancials, newProject, type PrismProject } from '@/modules/projects/model';

/** The odds a promoted idea starts with, before anyone estimates them. */
const IDEA_PROBABILITIES = {
  probabilityFeasibilitySuccess: 0.7,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
};

interface CreatePrismProjectFromIdeaOptions {
  projectId: string;
  title: string;
  description: string;
  submittedBy: string;
  tags: string[];
  portfolioId: string;
  /** The portfolio's default discount rate (0-1). */
  discountRate: number;
  createdAt: string;
  /** The brief's product description; blank leaves the brief empty. */
  canvasDescription: string;
}

/** A promoted idea's project: discovery, Gate 1, led by the submitter. Who sponsors it, and its TRL, nobody has said yet. */
export function createPrismProjectFromIdea({
  projectId,
  title,
  description,
  submittedBy,
  tags,
  portfolioId,
  discountRate,
  createdAt,
  canvasDescription,
}: CreatePrismProjectFromIdeaOptions): PrismProject {
  return newProject(
    {
      id: projectId,
      portfolioId,
      name: title.trim(),
      description: description.trim(),
      stage: 'discovery',
      gateNumber: 1,
      innovationType: 'incremental',
      processVariant: 'full',
      trackType: 'commercial',
      sponsor: '',
      lead: submittedBy,
      tags,
      financials: newFinancials(discountRate, IDEA_PROBABILITIES),
      ...(canvasDescription ? { canvas: { productDescription: canvasDescription.trim() } } : {}),
    },
    createdAt,
  );
}
