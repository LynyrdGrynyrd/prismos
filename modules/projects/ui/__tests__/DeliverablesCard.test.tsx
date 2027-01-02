import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { DeliverablesCard } from '../DeliverablesCard';
import { ProjectFacts } from '../project-page/ProjectFacts';

describe('DeliverablesCard', () => {
  const updatePrismProject = vi.fn();

  beforeEach(() => {
    updatePrismProject.mockClear();
    useStore.setState({
      viewerRole: null,
      updatePrismProject,
    });
  });

  it('adds a validated deliverable link, rejects unsafe URLs, and removes links', async () => {
    const user = userEvent.setup();
    const project = makeProject({ stage: 'development' });
    const { container } = render(<DeliverablesCard project={project} />);
    expect(screen.getByText('—')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add link' }));
    await user.type(screen.getByLabelText('Title'), 'Business Case');
    await user.type(screen.getByLabelText('URL'), 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: 'Save link' }));

    expect(screen.getByLabelText('URL')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter an http:// or https:// URL.')).toBeInTheDocument();
    expect(updatePrismProject).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('URL'));
    await user.type(screen.getByLabelText('URL'), 'https://example.com/business-case');
    await user.click(screen.getByRole('button', { name: 'Save link' }));

    expect(updatePrismProject).toHaveBeenCalledWith(
      project.id,
      expect.objectContaining({
        deliverables: [
          expect.objectContaining({
            stage: 'development',
            title: 'Business Case',
            url: 'https://example.com/business-case',
            status: 'draft',
          }),
        ],
      }),
    );

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders read-only status badges for viewer role and hides polymer fields under general-digital preset', async () => {
    const project = makeProject({
      trl: 6,
      mrl: 4,
      scaleUpStage: 'pilot',
      lcaStatus: 'full',
      sustainability: ['recycled-content'],
      deliverables: [
        {
          id: 'del-1',
          stage: 'development',
          title: 'Test Plan',
          url: 'https://example.com/plan',
          status: 'approved',
          updatedAt: '2027-01-01T00:00:00.000Z',
        },
      ],
    });
    useStore.setState({
      viewerRole: 'viewer',
      portfolioSettings: { ...useStore.getState().portfolioSettings, industryPreset: 'general-digital' },
    });

    const { container } = render(
      <div>
        <DeliverablesCard project={project} />
        <ProjectFacts project={project} />
      </div>,
    );

    expect(screen.queryByRole('button', { name: 'Add link' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove Test Plan' })).toBeNull();
    expect(screen.getByText('Approved')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Test Plan' })).toHaveAttribute('href', 'https://example.com/plan');

    // Polymer-only facts are hidden without altering stored project fields.
    expect(screen.getByText('TRL 6')).toBeInTheDocument();
    expect(screen.queryByText(/MRL/i)).toBeNull();
    expect(screen.queryByText('Scale-up')).toBeNull();
    expect(screen.queryByText('Sustainability')).toBeNull();
    expect(screen.queryByText('LCA status')).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });
});
