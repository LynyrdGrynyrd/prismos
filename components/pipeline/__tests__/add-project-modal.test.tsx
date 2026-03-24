import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

const mockAddProject = vi.fn();

vi.mock('@/store', () => ({
  useStore: (selector: (s: { addProject: typeof mockAddProject }) => unknown) =>
    selector({ addProject: mockAddProject }),
}));

import { AddProjectModal } from '../add-project-modal';

const BASE_VALUES = {
  name: 'Test Project',
  description: 'A test description',
  sector: 'Advanced Materials',
  partnerName: 'ACME Corp',
};

describe('AddProjectModal', () => {
  beforeEach(() => {
    mockAddProject.mockReset();
    mockAddProject.mockResolvedValue(undefined);
  });

  it('renders dialog when open=true', () => {
    render(<AddProjectModal open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('New Project')).toBeInTheDocument();
  });

  it('does not render dialog content when open=false', () => {
    render(<AddProjectModal open={false} onOpenChange={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows all required form fields', () => {
    render(<AddProjectModal open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByPlaceholderText('Project name')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Project summary and objectives')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Lead partner or company')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('e.g. Advanced Materials')).toBeInTheDocument();
    // projectType and priority are Select fields — check labels
    expect(screen.getByText('Project Type')).toBeInTheDocument();
    expect(screen.getByText('Priority')).toBeInTheDocument();
  });

  it('calls addProject with correct defaults on submit', async () => {
    const user = userEvent.setup({ delay: null });
    const onOpenChange = vi.fn();
    render(<AddProjectModal open={true} onOpenChange={onOpenChange} />);

    await user.type(screen.getByPlaceholderText('Project name'), BASE_VALUES.name);
    await user.type(screen.getByPlaceholderText('Project summary and objectives'), BASE_VALUES.description);
    await user.type(screen.getByPlaceholderText('Lead partner or company'), BASE_VALUES.partnerName);
    await user.type(screen.getByPlaceholderText('e.g. Advanced Materials'), BASE_VALUES.sector);

    await user.click(screen.getByRole('button', { name: 'Add Project' }));

    await waitFor(() => {
      expect(mockAddProject).toHaveBeenCalledOnce();
    });

    const callArg = mockAddProject.mock.calls[0][0];
    expect(callArg.stageTemplateId).toBe('pic-default');
    expect(callArg.stageId).toBe('ideation');
    expect(callArg.gateStatus).toBe('idle');
    expect(callArg.status).toBe('active');
    expect(callArg.teamMembers).toEqual([]);
    expect(callArg.auditLog).toEqual([]);
    expect(callArg.name).toBe(BASE_VALUES.name);
    expect(callArg.partnerName).toBe(BASE_VALUES.partnerName);
  }, 15000);

  it('dialog closes after successful submit', async () => {
    const user = userEvent.setup({ delay: null });
    const onOpenChange = vi.fn();
    render(<AddProjectModal open={true} onOpenChange={onOpenChange} />);

    await user.type(screen.getByPlaceholderText('Project name'), BASE_VALUES.name);
    await user.type(screen.getByPlaceholderText('Project summary and objectives'), BASE_VALUES.description);
    await user.type(screen.getByPlaceholderText('Lead partner or company'), BASE_VALUES.partnerName);
    await user.type(screen.getByPlaceholderText('e.g. Advanced Materials'), BASE_VALUES.sector);

    await user.click(screen.getByRole('button', { name: 'Add Project' }));

    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  }, 15000);

  it('Cancel button closes dialog without submitting', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<AddProjectModal open={true} onOpenChange={onOpenChange} />);

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mockAddProject).not.toHaveBeenCalled();
  });
});
