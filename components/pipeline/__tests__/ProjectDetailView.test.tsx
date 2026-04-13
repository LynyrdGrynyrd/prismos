import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/store';
import type { PrismProject } from '@/types/prism-project';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

vi.mock('@/components/gates/GateReviewHistory', () => ({
  GateReviewHistory: () => <div>Gate review history</div>,
}));

vi.mock('@/components/gates/GateReviewForm', () => ({
  GateReviewForm: () => <div>Gate review form</div>,
}));

vi.mock('../BudgetVarianceCard', () => ({
  BudgetVarianceCard: () => <div>Budget variance</div>,
}));

vi.mock('../TtmTimelineBar', () => ({
  TtmTimelineBar: () => <div>TTM timeline</div>,
}));

vi.mock('../TeamMemberEditor', () => ({
  TeamMemberEditor: ({ onChange, members }: { onChange: (members: PrismProject['teamMembers']) => void; members: PrismProject['teamMembers'] }) => (
    <button type="button" onClick={() => onChange(members)}>
      Team member editor
    </button>
  ),
}));

vi.mock('@/components/prism/ProjectCanvas', () => ({
  ProjectCanvas: () => <div>Project canvas</div>,
}));

import { ProjectDetailView } from '../ProjectDetailView';

const BASE_PROJECT: PrismProject = {
  id: 'proj-1',
  portfolioId: 'portfolio-1',
  name: 'Drafted Project',
  description: 'Project detail status draft test',
  stage: 'development',
  gateNumber: 3,
  innovationType: 'adjacent',
  status: 'active',
  trl: 5,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'CTO',
  lead: 'PM One',
  teamMembers: [],
  stakeholders: [],
  prismEvaluations: [],
  financials: {
    devCost: 100,
    commercializationCost: 50,
    validationCost: 25,
    feasibilityCost: 10,
    discountRate: 0.05,
    cashFlows: [],
    probabilityFeasibilitySuccess: 0.8,
    probabilityDevelopmentSuccess: 0.7,
    probabilityValidationSuccess: 0.6,
    probabilityCommercialSuccess: 0.5,
    resourcesRemaining: 100_000,
    resourcesRemainingUnit: 'dollars',
    pv: 0,
    ecv: 0,
  },
  gateDecisions: [],
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('ProjectDetailView', () => {
  beforeEach(() => {
    useStore.setState({
      prismProjects: [BASE_PROJECT],
      updatePrismProject: vi.fn(),
      deletePrismProject: vi.fn(),
    });
  });

  it('keeps status changes in the local edit session until save', async () => {
    const user = userEvent.setup();

    render(<ProjectDetailView projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: /edit project/i }));
    await user.click(screen.getByRole('button', { name: /put on hold/i }));

    const updatePrismProject = useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;
    expect(updatePrismProject).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(updatePrismProject).toHaveBeenCalledTimes(1);
    expect(updatePrismProject).toHaveBeenCalledWith(
      'proj-1',
      expect.objectContaining({
        status: 'on-hold',
        stage: 'development',
        gateNumber: 3,
      }),
    );
  });
});
