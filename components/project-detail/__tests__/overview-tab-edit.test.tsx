import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import type { Project } from '@/types/project';

const mockUpdateProject = vi.fn();

vi.mock('@/store', () => ({
  useStore: (selector: (s: { updateProject: typeof mockUpdateProject; impactEntries: []; ipDisclosures: [] }) => unknown) =>
    selector({ updateProject: mockUpdateProject, impactEntries: [], ipDisclosures: [] }),
}));

// Sub-components that reach into the store with separate selectors
vi.mock('@/components/impact/impact-by-project', () => ({
  ImpactByProject: () => null,
}));
vi.mock('@/components/ip/ip-by-project', () => ({
  IPByProject: () => null,
}));
vi.mock('@/components/project-detail/pre-competitive-boundary', () => ({
  PreCompetitiveBoundaryEditor: () => null,
}));
vi.mock('@/components/project-detail/trl-history', () => ({
  TRLHistory: () => null,
}));

import { OverviewTab } from '../overview-tab';

const TEST_PROJECT: Project = {
  id: 'proj-1',
  name: 'Alpha Project',
  description: 'Original description',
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

describe('OverviewTab edit mode', () => {
  beforeEach(() => {
    mockUpdateProject.mockReset();
    mockUpdateProject.mockResolvedValue(undefined);
  });

  it('renders in read mode by default (InfoCard display)', () => {
    render(<OverviewTab project={TEST_PROJECT} />);
    expect(screen.getByText('Original description')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
    // No Save or Cancel in read mode
    expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('clicking Edit button switches to edit mode', async () => {
    const user = userEvent.setup();
    render(<OverviewTab project={TEST_PROJECT} />);

    await user.click(screen.getByRole('button', { name: /edit/i }));

    expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
  });

  it('edit mode shows input fields for editable properties', async () => {
    const user = userEvent.setup();
    render(<OverviewTab project={TEST_PROJECT} />);

    await user.click(screen.getByRole('button', { name: /edit/i }));

    // Description textarea becomes editable
    expect(screen.getByDisplayValue('Original description')).toBeInTheDocument();
    // Project name input
    expect(screen.getByDisplayValue('Alpha Project')).toBeInTheDocument();
    // Sector and partnerName inputs
    expect(screen.getByDisplayValue('Polymers')).toBeInTheDocument();
    expect(screen.getByDisplayValue('ACME Corp')).toBeInTheDocument();
  });

  it('Cancel button reverts to read mode without saving', async () => {
    const user = userEvent.setup();
    render(<OverviewTab project={TEST_PROJECT} />);

    await user.click(screen.getByRole('button', { name: /edit/i }));

    const nameInput = screen.getByDisplayValue('Alpha Project');
    await user.clear(nameInput);
    await user.type(nameInput, 'Modified Name');

    await user.click(screen.getByRole('button', { name: /cancel/i }));

    expect(mockUpdateProject).not.toHaveBeenCalled();
    // Back in read mode — the edit button is visible again
    expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
    // Draft changes discarded
    expect(screen.queryByDisplayValue('Modified Name')).not.toBeInTheDocument();
  });

  it('Save button calls updateProject with draft values', async () => {
    const user = userEvent.setup();
    render(<OverviewTab project={TEST_PROJECT} />);

    await user.click(screen.getByRole('button', { name: /edit/i }));

    const sectorInput = screen.getByDisplayValue('Polymers');
    await user.clear(sectorInput);
    await user.type(sectorInput, 'Advanced Coatings');

    await user.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => {
      expect(mockUpdateProject).toHaveBeenCalledOnce();
    });
    expect(mockUpdateProject).toHaveBeenCalledWith('proj-1', expect.objectContaining({ sector: 'Advanced Coatings' }));
  });

  it('Save exits edit mode on success', async () => {
    const user = userEvent.setup();
    render(<OverviewTab project={TEST_PROJECT} />);

    await user.click(screen.getByRole('button', { name: /edit/i }));
    await user.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument();
  });
});
