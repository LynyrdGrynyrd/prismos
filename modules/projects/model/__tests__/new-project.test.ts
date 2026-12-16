import { describe, expect, it } from 'vitest';
import { EVEN_PROBABILITIES, newFinancials, newProject } from '../new-project';

const NOW = '2026-12-16T12:00:00.000Z';
const FIELDS = {
  id: 'p1',
  portfolioId: 'portfolio-default',
  name: 'Name',
  description: 'Desc',
  stage: 'discovery',
  gateNumber: 1,
  innovationType: 'incremental',
  trl: 2,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'Sam',
  lead: 'Lee',
  financials: newFinancials(0.08, EVEN_PROBABILITIES),
} as const;

describe('newProject', () => {
  it('starts active with no team, stakeholders, evaluations or tags, created and updated now', () => {
    expect(newProject({ ...FIELDS, financials: { ...FIELDS.financials } }, NOW)).toMatchObject({
      status: 'active',
      teamMembers: [],
      stakeholders: [],
      prismEvaluations: [],
      tags: [],
      createdAt: NOW,
      updatedAt: NOW,
    });
  });

  it('keeps what the caller gives', () => {
    const project = newProject({ ...FIELDS, financials: { ...FIELDS.financials }, status: 'on-hold', tags: ['a'] }, NOW);
    expect(project).toMatchObject({ status: 'on-hold', tags: ['a'], name: 'Name', portfolioId: 'portfolio-default' });
  });
});

describe('newFinancials', () => {
  it('has no costs, cash flows or resources, at the given rate and probabilities', () => {
    expect(newFinancials(0.08, EVEN_PROBABILITIES)).toEqual({
      devCost: 0,
      commercializationCost: 0,
      validationCost: 0,
      feasibilityCost: 0,
      discountRate: 0.08,
      cashFlows: [],
      probabilityFeasibilitySuccess: 0.5,
      probabilityDevelopmentSuccess: 0.5,
      probabilityValidationSuccess: 0.5,
      probabilityCommercialSuccess: 0.5,
      resourcesRemaining: 0,
      resourcesRemainingUnit: 'dollars',
      pv: 0,
      ecv: 0,
    });
  });
});
