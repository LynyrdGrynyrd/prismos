import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import type { Project } from '@/types/project';

const mockDeleteProject = vi.fn();

const TEST_PROJECT: Project = {
  id: 'proj-1',
  name: 'Alpha Project',
  description: 'Test description',
  stageTemplateId: 'pic-default',
  stageId: 'ideation',
  gateStatus: 'idle',
  projectType: 'light',
  priority: 'medium',
  status: 'active',
  sector: 'Polymers',
  partnerName: 'ACME Corp',
  teamMembers: [],
  stakeholders: [],
  tasks: [],
  milestones: [],
  deliverables: [],
  risks: [],
  revenueProjections: [],
  evaluations: [],
  auditLog: [],
  comments: [],
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
};

vi.mock('@/store', () => ({
  useStore: (selector: (s: {
    projects: Project[];
    deleteProject: typeof mockDeleteProject;
    updateProject: () => void;
    impactEntries: [];
    ipDisclosures: [];
    portfolioConfig: { trlScale: [] };
    decisionsForProject: () => [];
    addGateDecision: () => void;
    currentEvaluation: null;
    startEvaluation: () => void;
    clearEvaluation: () => void;
  }) => unknown) =>
    selector({
      projects: [TEST_PROJECT],
      deleteProject: mockDeleteProject,
      updateProject: vi.fn(),
      impactEntries: [],
      ipDisclosures: [],
      portfolioConfig: { trlScale: [] },
      decisionsForProject: () => [],
      addGateDecision: vi.fn(),
      currentEvaluation: null,
      startEvaluation: vi.fn(),
      clearEvaluation: vi.fn(),
    }),
}));

// Mock all tab content to keep tests focused on the delete flow
vi.mock('@/components/project-detail/overview-tab', () => ({ OverviewTab: () => null }));
vi.mock('@/components/project-detail/tasks-tab', () => ({ TasksTab: () => null }));
vi.mock('@/components/project-detail/risks-tab', () => ({ RisksTab: () => null }));
vi.mock('@/components/project-detail/financials-tab', () => ({ FinancialsTab: () => null }));
vi.mock('@/components/project-detail/evaluations-tab', () => ({ EvaluationsTab: () => null }));
vi.mock('@/components/project-detail/gate-decisions-tab', () => ({ GateDecisionsTab: () => null }));
vi.mock('@/components/project-detail/activity-tab', () => ({ ActivityTab: () => null }));
vi.mock('@/components/prism/prism-drawer', () => ({ PrismDrawer: () => null }));

import { ProjectDetailDrawer } from '../project-detail-drawer';

describe('ProjectDetailDrawer delete flow', () => {
  beforeEach(() => {
    mockDeleteProject.mockReset();
    mockDeleteProject.mockResolvedValue(undefined);
  });

  it('Delete button is visible when project is selected', () => {
    render(<ProjectDetailDrawer projectId="proj-1" onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: /delete project/i })).toBeInTheDocument();
  });

  it('clicking Delete shows AlertDialog confirmation', async () => {
    const user = userEvent.setup();
    render(<ProjectDetailDrawer projectId="proj-1" onClose={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /delete project/i }));

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByText('Delete project?')).toBeInTheDocument();
  });

  it('Cancel in AlertDialog keeps project and does not call deleteProject', async () => {
    const user = userEvent.setup();
    render(<ProjectDetailDrawer projectId="proj-1" onClose={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /delete project/i }));
    await user.click(screen.getByRole('button', { name: /cancel/i }));

    expect(mockDeleteProject).not.toHaveBeenCalled();
    // AlertDialog dismissed
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
  });

  it('Confirm in AlertDialog calls deleteProject and closes drawer', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<ProjectDetailDrawer projectId="proj-1" onClose={onClose} />);

    await user.click(screen.getByRole('button', { name: /delete project/i }));
    // The confirm button text in AlertDialogAction
    await user.click(screen.getByRole('button', { name: /^delete$/i }));

    await waitFor(() => {
      expect(mockDeleteProject).toHaveBeenCalledWith('proj-1');
    });
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
  });
});
