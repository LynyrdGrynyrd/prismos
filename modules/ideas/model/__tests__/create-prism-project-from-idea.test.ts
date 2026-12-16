import { describe, expect, it } from 'vitest';
import { createPrismProjectFromIdea } from '../create-prism-project-from-idea';

const OPTIONS = {
  projectId: 'p-idea',
  title: ' Idea title ',
  description: ' Desc ',
  submittedBy: 'Ana',
  tags: ['a'],
  portfolioId: 'pf-1',
  discountRate: 0.07,
  createdAt: '2026-12-16T00:00:00.000Z',
  trl: 1,
  canvasDescription: ' Desc ',
};

describe('createPrismProjectFromIdea', () => {
  it('opens Gate 1 discovery with the submitter as sponsor and lead, and the idea odds', () => {
    const project = createPrismProjectFromIdea(OPTIONS);
    expect(project).toMatchObject({
      id: 'p-idea',
      portfolioId: 'pf-1',
      name: 'Idea title',
      description: 'Desc',
      stage: 'discovery',
      gateNumber: 1,
      sponsor: 'Ana',
      lead: 'Ana',
      tags: ['a'],
      canvas: { productDescription: 'Desc' },
      createdAt: OPTIONS.createdAt,
      updatedAt: OPTIONS.createdAt,
    });
    expect(project.financials).toMatchObject({
      discountRate: 0.07,
      probabilityFeasibilitySuccess: 0.7,
      probabilityDevelopmentSuccess: 0.7,
      probabilityValidationSuccess: 0.8,
      probabilityCommercialSuccess: 0.6,
    });
  });

  it('leaves the brief empty for a blank description', () => {
    expect(createPrismProjectFromIdea({ ...OPTIONS, canvasDescription: '' })).not.toHaveProperty('canvas');
  });
});
