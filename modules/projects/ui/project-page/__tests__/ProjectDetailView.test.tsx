import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeObjective } from '@/composition/testing/fixtures/objectives';
import { PROJECT_NAME_MAX, type PrismProject } from '@/modules/projects/model/prism-project';
import { DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { calculateAllFinancials } from '@/modules/financials/model';
import { applyPatch } from '@/shared/lib/patch';

const router = vi.hoisted(() => ({ push: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
const flush = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/modules/projects/state', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/projects/state')>()),
  flushQueuedPrismProjectWrites: flush,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock('@/modules/gates/ui/GateReviewHistory', () => ({
  GateReviewHistory: () => <div>Gate review history</div>,
}));

vi.mock('@/modules/gates/ui/GateReviewForm', () => ({
  GateReviewForm: () => <div>Gate review form</div>,
}));

vi.mock('@/modules/projects/ui/BudgetVarianceCard', () => ({
  BudgetVarianceCard: () => <div>Budget variance</div>,
}));

vi.mock('@/modules/projects/ui/TtmTimelineBar', () => ({
  TtmTimelineBar: () => <div>TTM timeline</div>,
}));

// Counts its renders: it renders whenever the edit view does.
const teamEditor = vi.hoisted(() => ({ renders: 0 }));
vi.mock('@/modules/projects/ui/TeamMemberEditor', () => ({
  TeamMemberEditor: ({ onChange, members }: { onChange: (members: PrismProject['teamMembers']) => void; members: PrismProject['teamMembers'] }) => {
    teamEditor.renders += 1;
    return (
      <button type="button" onClick={() => onChange(members)}>
        Team member editor
      </button>
    );
  },
}));

vi.mock('@/modules/prism/ui/ProjectCanvas', () => ({
  ProjectCanvas: () => <div>Project canvas</div>,
}));

vi.mock('@/modules/qualification/ui/CustomerQualificationCard', () => ({
  CustomerQualificationCard: ({ projectId }: { projectId: string }) => <div>Customer qualification for {projectId}</div>,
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
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/** The project with what the page saved on top; the store's action is a mock. */
const savedProject = () => ({
  ...useStore.getState().prismProjects[0]!,
  ...((useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>).mock.calls[0]![1] as Partial<PrismProject>),
});

/** What a term of the page's lists says: a fact below the band, or a figure in it, whose name is a button that opens its definition. */
const fact = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent;
const figure = (term: string) => screen.getByText(term, { selector: 'dt, dt button' }).closest('dt')!.nextElementSibling?.textContent;

describe('ProjectDetailView', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/pipeline/proj-1');
    useStore.setState({
      prismProjects: [BASE_PROJECT],
      updatePrismProject: vi.fn(),
      deleteProject: vi.fn(),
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
    // Only the change: another tab may have saved the other fields since the form opened.
    expect(updatePrismProject).toHaveBeenCalledWith('proj-1', { status: 'on-hold' });
  });

  // An emptied name saved, leaving a blank heading and a Delete that needed no typing.
  it.each([
    ['Project Name', 'Name is required'],
    ['Sponsor', 'Sponsor is required'],
    ['Lead', 'Lead is required'],
  ])('refuses to save an empty %s and says why', async (label, message) => {
    const user = userEvent.setup();
    render(<ProjectDetailView projectId="proj-1" />);
    await user.click(screen.getByRole('button', { name: 'Edit project' }));
    const field = screen.getByLabelText(label);
    await user.clear(field);
    await user.type(field, '   ');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(useStore.getState().updatePrismProject).not.toHaveBeenCalled();
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  // "Project updated" showed before the save had gone through, also when it was refused.
  it('says "Project updated" only once the save has gone through', async () => {
    toast.success.mockClear();
    const user = userEvent.setup();
    render(<ProjectDetailView projectId="proj-1" />);

    flush.mockResolvedValueOnce(false);
    await user.click(screen.getByRole('button', { name: 'Edit project' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(flush).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalledWith('Project updated');

    flush.mockResolvedValueOnce(true);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Project updated'));
  });

  it('saves a name without its surrounding spaces', async () => {
    const user = userEvent.setup();
    render(<ProjectDetailView projectId="proj-1" />);
    await user.click(screen.getByRole('button', { name: 'Edit project' }));
    await user.clear(screen.getByLabelText('Project Name'));
    await user.type(screen.getByLabelText('Project Name'), '  Renamed  ');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(useStore.getState().updatePrismProject).toHaveBeenCalledWith('proj-1', expect.objectContaining({ name: 'Renamed' }));
  });

  it('edits a stored name longer than PROJECT_NAME_MAX as the cut name it saves', async () => {
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, name: 'L'.repeat(200) }] });
    const user = userEvent.setup();
    render(<ProjectDetailView projectId="proj-1" />);
    await user.click(screen.getByRole('button', { name: 'Edit project' }));

    expect(screen.getByLabelText('Project Name')).toHaveAttribute('maxLength', String(PROJECT_NAME_MAX));
    expect(screen.getByLabelText('Project Name')).toHaveValue('L'.repeat(PROJECT_NAME_MAX));
  });

  // The project tabs and the sidebar left unsaved edits behind without a word.
  it('asks before an in-app link leaves unsaved edits', async () => {
    const user = userEvent.setup();
    router.push.mockClear();
    render(<ProjectDetailView projectId="proj-1" />);
    await user.click(screen.getByRole('button', { name: 'Edit project' }));
    await user.type(screen.getByLabelText('Project Name'), ' renamed');
    const prismTab = screen.getByRole('link', { name: 'PRISM' });

    await user.click(prismTab);
    expect(screen.getByRole('alertdialog', { name: 'Discard unsaved changes?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Project Name')).toHaveValue('Drafted Project renamed');
    expect(router.push).not.toHaveBeenCalled();

    await user.click(prismTab);
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(router.push).toHaveBeenCalledWith('/pipeline/proj-1/prism');
    expect(useStore.getState().updatePrismProject).not.toHaveBeenCalled();
  });

  it('lets a link go without asking when nothing was changed', async () => {
    const user = userEvent.setup();
    render(<ProjectDetailView projectId="proj-1" />);
    await user.click(screen.getByRole('button', { name: 'Edit project' }));
    fireEvent.click(screen.getByRole('link', { name: 'PRISM' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('shows Edit and the review controls only to a role that may change the project', () => {
    useStore.setState({ viewerRole: 'evaluator', prismProjects: [{ ...BASE_PROJECT, stage: 'post-launch' }] });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<ProjectDetailView projectId="proj-1" />);

    expect(screen.queryByRole('button', { name: 'Edit project' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Complete Post-Launch Review' })).toBeNull();
  });

  describe('edit mode focus', () => {
    it('puts the caret in the project name when editing starts', async () => {
      render(<ProjectDetailView projectId="proj-1" />);

      await userEvent.click(screen.getByRole('button', { name: 'Edit project' }));

      expect(screen.getByLabelText('Project Name')).toHaveFocus();
      expect(screen.getByLabelText('Project Name')).toHaveValue('Drafted Project');
    });

    it.each(['Cancel', 'Save'])('gives focus back to Edit on %s', async (action) => {
      render(<ProjectDetailView projectId="proj-1" />);

      await userEvent.click(screen.getByRole('button', { name: 'Edit project' }));
      await userEvent.click(screen.getByRole('button', { name: action }));

      expect(screen.getByRole('button', { name: 'Edit project' })).toHaveFocus();
    });

    it('opens the edit view in one render', () => {
      render(<ProjectDetailView projectId="proj-1" />);
      teamEditor.renders = 0;

      fireEvent.click(screen.getByRole('button', { name: 'Edit project' }));

      expect(teamEditor.renders).toBe(1);
    });
  });

  it('names a missing project in a level-1 heading, with a way back', () => {
    render(<ProjectDetailView projectId="proj-missing" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Project not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Pipeline' })).toHaveAttribute('href', '/pipeline');
  });

  it('shows an on-hold status in the same warning badge as the pipeline', () => {
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, status: 'on-hold' }] });
    render(<ProjectDetailView projectId="proj-1" />);

    expect(screen.getByText('On Hold')).toHaveClass('bg-warning/10', 'text-warning');
  });

  it('shows the saved gate and leaves the gate to the store when the stage is unchanged', async () => {
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, stage: 'business-case', gateNumber: 2 }],
    });
    const user = userEvent.setup();

    render(<ProjectDetailView projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: /edit project/i }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const updatePrismProject = useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;
    expect(updatePrismProject).toHaveBeenCalledWith('proj-1', {});
  });

  describe('stage moves', () => {
    // Radix Select calls these, and jsdom lacks them.
    beforeAll(() => {
      Element.prototype.hasPointerCapture = () => false;
      Element.prototype.releasePointerCapture = () => undefined;
      Element.prototype.scrollIntoView = () => undefined;
    });

    const demo = (id: string) => DEMO_SETS[0].projects.find((p) => p.id === id)!;

    it('offers HFFR, in testing before Gate 5, no stage but its own', async () => {
      const hffr = demo('proj-hffr-pa6');
      useStore.setState({ prismProjects: [hffr] });
      const user = userEvent.setup();
      const { container } = render(<ProjectDetailView projectId={hffr.id} />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      await user.click(screen.getByRole('combobox', { name: 'Stage' }));

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Testing']);
      await user.keyboard('{Escape}');
      expect(await axe(container)).toHaveNoViolations();
    });

    it('offers HFFR, in testing, only the process variants that have a testing stage', async () => {
      const hffr = demo('proj-hffr-pa6');
      useStore.setState({ prismProjects: [hffr] });
      const user = userEvent.setup();
      render(<ProjectDetailView projectId={hffr.id} />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      await user.click(screen.getByRole('combobox', { name: 'Process variant' }));

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Full', 'Lite', 'Xpress']);
    });

    it('shows no next gate for a killed project', () => {
      const lowVoc = demo('proj-low-voc-interior');
      useStore.setState({ prismProjects: [lowVoc] });
      render(<ProjectDetailView projectId={lowVoc.id} />);

      expect(figure('Next gate')).toBe('—');
      expect(screen.queryByText('Next step')).toBeNull();
    });

    it('locks the stage of a killed project', async () => {
      const lowVoc = demo('proj-low-voc-interior');
      useStore.setState({ prismProjects: [lowVoc] });
      const user = userEvent.setup();
      render(<ProjectDetailView projectId={lowVoc.id} />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));

      expect(screen.getByRole('combobox', { name: 'Stage' })).toBeDisabled();
    });

    it('takes a reason for a project killed before one was asked, past the 30 days too', async () => {
      const { killReason: _killReason, ...synflow } = DEMO_PROJECTS.find((p) => p.id === 'proj-synflow-valve')!;
      useStore.setState({ prismProjects: [synflow] });
      const user = userEvent.setup();
      const { container } = render(<ProjectDetailView projectId={synflow.id} />);
      await user.click(screen.getByRole('button', { name: /edit project/i }));

      const reasons = within(screen.getByRole('radiogroup', { name: 'Reason' }));
      for (const radio of reasons.getAllByRole('radio')) expect(radio).toHaveAttribute('aria-checked', 'false');
      expect(await axe(container)).toHaveNoViolations();
      await user.click(reasons.getByRole('radio', { name: 'Licensed out' }));
      expect(document.getElementById('edit-status')).toHaveTextContent(/^Licensed out/);
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(useStore.getState().updatePrismProject).toHaveBeenCalledExactlyOnceWith(synflow.id, { killReason: 'licensed-out' });
    });

    it('saves a Kill with its reason, and a Restore without it', async () => {
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);
      await user.click(screen.getByRole('button', { name: /edit project/i }));
      expect(screen.queryByRole('radiogroup', { name: 'Reason' })).toBeNull();
      const kill = async (reason: string) => {
        await user.click(screen.getByRole('button', { name: 'Kill' }));
        const dialog = within(await screen.findByRole('alertdialog'));
        await user.click(dialog.getByRole('radio', { name: reason }));
        await user.click(dialog.getByRole('button', { name: 'Kill' }));
      };
      await kill('Market');
      expect(screen.getByRole('radio', { name: 'Market' })).toHaveAttribute('aria-checked', 'true');
      await user.click(screen.getByRole('button', { name: 'Restore' }));
      expect(screen.queryByRole('radiogroup', { name: 'Reason' })).toBeNull();
      await kill('Technical');
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(useStore.getState().updatePrismProject).toHaveBeenCalledExactlyOnceWith('proj-1', { status: 'killed', killReason: 'technical' });
    });

    it('offers Mark Complete at launch, not before', async () => {
      const hffr = demo('proj-hffr-pa6');
      const pcrColor = demo('proj-pcr-color-concentrate');
      useStore.setState({ prismProjects: [hffr, pcrColor] });
      const user = userEvent.setup();
      const { container, unmount } = render(<ProjectDetailView projectId={hffr.id} />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      expect(screen.queryByRole('button', { name: 'Mark Complete' })).toBeNull();
      expect(await axe(container)).toHaveNoViolations();
      unmount();

      render(<ProjectDetailView projectId={pcrColor.id} />);
      await user.click(screen.getByRole('button', { name: /edit project/i }));
      expect(screen.getByRole('button', { name: 'Mark Complete' })).toBeInTheDocument();
    });

    it('closes the restore window of SynFlow, killed in 2025', async () => {
      const synflow = DEMO_PROJECTS.find((p) => p.id === 'proj-synflow-valve')!;
      useStore.setState({ prismProjects: [synflow] });
      const user = userEvent.setup();
      render(<ProjectDetailView projectId={synflow.id} />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));

      expect(screen.getByRole('button', { name: 'Restore' })).toBeDisabled();
    });

    it('leaves recycling to a recorded gate review', async () => {
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));

      expect(screen.queryByText('Recycle to...')).toBeNull();
    });

    it('shows an AI-adoption project on RAPID, with no innovation type, readiness or product markets', async () => {
      useStore.setState({ prismProjects: [{ ...BASE_PROJECT, trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2 }] });
      const user = userEvent.setup();
      const { container } = render(<ProjectDetailView projectId="proj-1" />);

      expect(screen.getByText('Acquisition and Testing (Stage 2)')).toBeInTheDocument();
      expect(screen.getByText('AI Adoption track · RAPID process')).toBeInTheDocument();
      expect(screen.queryByText('Readiness')).toBeNull();
      expect(screen.queryByText('Technology newness')).toBeNull();
      expect(screen.queryByText('End markets')).toBeNull();

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      expect(screen.getByRole('combobox', { name: 'Process variant' })).toBeDisabled();
      expect(screen.getByRole('combobox', { name: 'Process variant' })).toHaveTextContent('RAPID');
      expect(screen.queryByRole('combobox', { name: 'Innovation type' })).toBeNull();
      expect(screen.queryByLabelText(/^TRL/)).toBeNull();
      expect(screen.queryByRole('group', { name: 'End markets' })).toBeNull();
      expect(await axe(container)).toHaveNoViolations();
    });

    it('locks the variant to RAPID when the track becomes AI adoption, and saves both', async () => {
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      await user.click(screen.getByRole('combobox', { name: 'Track type' }));
      await user.click(screen.getByRole('option', { name: 'AI Adoption' }));

      expect(screen.getByRole('combobox', { name: 'Process variant' })).toHaveTextContent('RAPID');
      expect(screen.getByRole('combobox', { name: 'Process variant' })).toBeDisabled();
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(savedProject()).toMatchObject({ trackType: 'ai-adoption', processVariant: 'rapid', stage: 'development' });
    });

    it('offers no stage RAPID lacks once the track becomes AI adoption', async () => {
      // Lite scoping may move on to business-case without a gate; RAPID has no scoping to go back to.
      useStore.setState({ prismProjects: [{ ...BASE_PROJECT, processVariant: 'lite', stage: 'scoping', gateNumber: 1 }] });
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      await user.click(screen.getByRole('combobox', { name: 'Stage' }));
      await user.click(screen.getByRole('option', { name: 'Business Case' }));
      await user.click(screen.getByRole('combobox', { name: 'Track type' }));
      await user.click(screen.getByRole('option', { name: 'AI Adoption' }));
      await user.click(screen.getByRole('combobox', { name: 'Stage' }));

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Due Diligence and Business Case (Stage 1)']);
    });

    it('offers AI adoption only where RAPID has the stage: not in scoping', async () => {
      useStore.setState({ prismProjects: [{ ...BASE_PROJECT, stage: 'scoping', gateNumber: 1 }] });
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      await user.click(screen.getByRole('combobox', { name: 'Track type' }));

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Commercial', 'Technology Development']);
    });
  });

  describe('post-launch review banner', () => {
    const atPostLaunch: PrismProject = { ...BASE_PROJECT, stage: 'post-launch', gateNumber: 5 };
    const review = (reviewType: 'initial' | 'final') => ({
      id: `plr-${reviewType}`,
      projectId: atPostLaunch.id,
      reviewType,
      metFinancialObjectives: true,
      reviewedBy: 'R',
      reviewedAt: '2026-08-01',
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
    });
    const banner = () => screen.queryByText('Post-launch review due.');

    it('asks an active project at post-launch for its Final review, even after an Initial one', () => {
      useStore.setState({ prismProjects: [atPostLaunch], postLaunchReviews: [] });
      const { unmount } = render(<ProjectDetailView projectId={atPostLaunch.id} />);
      expect(banner()).toBeInTheDocument();
      unmount();

      useStore.setState({
        prismProjects: [{ ...atPostLaunch, postLaunchReviewComplete: true }],
        postLaunchReviews: [review('initial')],
      });
      render(<ProjectDetailView projectId={atPostLaunch.id} />);
      expect(banner()).toBeInTheDocument();
    });

    it('asks nothing while the project form is open, so its Save cannot undo the review', async () => {
      useStore.setState({ prismProjects: [atPostLaunch], postLaunchReviews: [] });
      const user = userEvent.setup();
      render(<ProjectDetailView projectId={atPostLaunch.id} />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      expect(banner()).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(banner()).toBeInTheDocument();
    });

    it('asks nothing once the Final review is in, or of a killed or completed project', () => {
      for (const [project, reviews] of [
        [{ ...atPostLaunch, postLaunchReviewComplete: true }, [review('final')]],
        [{ ...atPostLaunch, status: 'killed' }, []],
        [{ ...atPostLaunch, status: 'completed' }, []],
      ] as const) {
        useStore.setState({ prismProjects: [project], postLaunchReviews: [...reviews] });
        const { unmount } = render(<ProjectDetailView projectId={project.id} />);
        expect(banner()).toBeNull();
        unmount();
      }
    });
  });

  describe('readiness', () => {
    // Radix Select calls these, and jsdom lacks them.
    beforeAll(() => {
      Element.prototype.hasPointerCapture = () => false;
      Element.prototype.releasePointerCapture = () => undefined;
      Element.prototype.scrollIntoView = () => undefined;
    });

    it('shows MRL and the scale-up stage beside TRL', () => {
      useStore.setState({ prismProjects: [{ ...BASE_PROJECT, mrl: 4, scaleUpStage: 'pilot' }] });
      render(<ProjectDetailView projectId="proj-1" />);
      expect(screen.getByText('TRL 5 · MRL 4')).toBeInTheDocument();
      expect(fact('Scale-up')).toBe('Pilot');
      expect(screen.queryByText(/MRL lags TRL/)).toBeNull();
    });

    it('flags chemically recycled PE, whose MRL lags its TRL by 2', async () => {
      const chemPe = DEMO_SETS[0].projects.find((p) => p.id === 'proj-chem-recycled-pe')!;
      useStore.setState({ prismProjects: [chemPe], isGateReviewsHydrated: true });
      onTestFinished(() => useStore.setState({ isGateReviewsHydrated: false }));
      const { container } = render(<ProjectDetailView projectId={chemPe.id} />);

      expect(screen.getByText('TRL 6 · MRL 4')).toBeInTheDocument();
      // On the Readiness card, and as a signal in the gate monitor once the reviews load.
      const signals = within(await screen.findByRole('list', { name: 'Signals' })).getAllByRole('listitem');
      const signal = signals.find((line) => line.textContent === 'MRL lags TRL by 2')!;
      for (const flag of [screen.getByText('MRL lags TRL by 2'), signal]) expect(flag.querySelector('svg')).not.toBeNull();
      expect(await axe(container)).toHaveNoViolations();
    });

    it('shows TRL alone when MRL and scale-up are not set, and claims no TRL nobody set', () => {
      const { unmount } = render(<ProjectDetailView projectId="proj-1" />);
      expect([fact('Readiness'), fact('Scale-up')]).toEqual(['TRL 5', '—']);
      unmount();
      const { trl: _trl, ...unclaimed } = BASE_PROJECT;
      useStore.setState({ prismProjects: [unclaimed] });
      render(<ProjectDetailView projectId="proj-1" />);
      expect(fact('Readiness')).toBe('—');
    });

    it('saves MRL and the scale-up stage', async () => {
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      await user.click(screen.getByRole('combobox', { name: /^MRL/ }));
      await user.click(screen.getByRole('option', { name: /^MRL 6/ }));
      await user.click(screen.getByRole('combobox', { name: 'Scale-up stage' }));
      await user.click(screen.getByRole('option', { name: 'First Production' }));
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(savedProject()).toMatchObject({ trl: 5, mrl: 6, scaleUpStage: 'first-production' });
    });

    it('clears MRL and the scale-up stage', async () => {
      useStore.setState({ prismProjects: [{ ...BASE_PROJECT, mrl: 4, scaleUpStage: 'pilot' }] });
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      expect(screen.getByRole('combobox', { name: /^TRL/ })).toHaveTextContent('TRL 5');
      await user.click(screen.getByRole('combobox', { name: /^MRL/ }));
      await user.click(screen.getByRole('option', { name: 'Not set' }));
      await user.click(screen.getByRole('combobox', { name: 'Scale-up stage' }));
      await user.click(screen.getByRole('option', { name: 'Not set' }));
      await user.click(screen.getByRole('button', { name: 'Save' }));

      const updatePrismProject = useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;
      const patch = updatePrismProject.mock.calls[0]![1] as Record<string, unknown>;
      expect(patch).toHaveProperty('mrl', undefined);
      expect(patch).toHaveProperty('scaleUpStage', undefined);
    });
  });

  describe('markets and goals', () => {
    const result = (id: string, title: string) => ({ id, title, unit: '', baseline: null, target: null, current: null, dueDate: null });
    const OKRS = [
      makeObjective('okr-a', 'Grow circular sales', 0, {
        keyResults: [result('a-kr-1', 'Recycled-content sales'), result('a-kr-2', 'Certified grades')],
      }),
      makeObjective('okr-b', 'Qualify faster', 1),
    ];
    const TAGGED: PrismProject = {
      ...BASE_PROJECT,
      endMarkets: ['packaging', 'electrical-electronics'],
      sustainability: ['recycled-content'],
      okrIds: ['okr-a'],
    };
    const withOkrs = (objectives: typeof OKRS) => useStore.setState({ objectives });

    beforeEach(() => {
      useStore.setState({ prismProjects: [TAGGED] });
      withOkrs(OKRS);
    });

    it('shows end markets, sustainability attributes and linked OKRs', () => {
      render(<ProjectDetailView projectId="proj-1" />);
      expect(screen.getByText('Packaging · Electrical & Electronics')).toBeInTheDocument();
      expect(screen.getByText('Recycled Content')).toBeInTheDocument();
      expect(screen.getByText('Grow circular sales')).toBeInTheDocument();
    });

    it('saves toggled tags in list order', async () => {
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      const markets = screen.getByRole('group', { name: 'End markets' });
      expect(within(markets).getByRole('button', { name: 'Packaging' })).toHaveAttribute('aria-pressed', 'true');
      await user.click(within(markets).getByRole('button', { name: 'Healthcare' }));
      await user.click(within(markets).getByRole('button', { name: 'Packaging' }));
      await user.click(within(screen.getByRole('group', { name: 'Sustainability' })).getByRole('button', { name: 'Bio-Based' }));
      await user.click(within(screen.getByRole('group', { name: 'OKRs' })).getByRole('button', { name: 'Qualify faster' }));
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(savedProject()).toMatchObject({
        endMarkets: ['healthcare', 'electrical-electronics'],
        sustainability: ['recycled-content', 'bio-based'],
        okrIds: ['okr-a', 'okr-b'],
      });
    });

    it('saves an emptied list as not set', async () => {
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      await user.click(within(screen.getByRole('group', { name: 'Sustainability' })).getByRole('button', { name: 'Recycled Content' }));
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(savedProject()).toHaveProperty('sustainability', undefined);
      expect(savedProject()).toHaveProperty('endMarkets', ['packaging', 'electrical-electronics']);
    });

    it('shows the LCA status, or — when it is not set', () => {
      useStore.setState({ prismProjects: [{ ...TAGGED, lcaStatus: 'preliminary' }] });
      const { unmount } = render(<ProjectDetailView projectId="proj-1" />);
      expect(screen.getByText('LCA status', { selector: 'dt' }).nextElementSibling).toHaveTextContent('Preliminary');
      unmount();
      useStore.setState({ prismProjects: [TAGGED] });
      render(<ProjectDetailView projectId="proj-1" />);
      expect(screen.getByText('LCA status', { selector: 'dt' }).nextElementSibling).toHaveTextContent(/^—$/);
    });

    it('saves one LCA status, and clears it when clicked again', async () => {
      const user = userEvent.setup();
      useStore.setState({ prismProjects: [{ ...TAGGED, lcaStatus: 'preliminary' }] });
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      const lca = screen.getByRole('radiogroup', { name: 'LCA status' });
      const radios = within(lca).getAllByRole('radio');
      expect(radios.map((b) => b.textContent)).toEqual(['No LCA yet', 'Preliminary', 'Full', 'Updated with test data']);
      expect(within(lca).getByRole('radio', { name: 'Preliminary' })).toHaveAttribute('aria-checked', 'true');
      expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1]);
      await user.click(within(lca).getByRole('radio', { name: 'Full' }));
      expect(within(lca).getByRole('radio', { name: 'Preliminary' })).toHaveAttribute('aria-checked', 'false');
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(savedProject()).toHaveProperty('lcaStatus', 'full');
    });

    it('saves a cleared LCA status as not set', async () => {
      const user = userEvent.setup();
      useStore.setState({ prismProjects: [{ ...TAGGED, lcaStatus: 'full' }] });
      render(<ProjectDetailView projectId="proj-1" />);
      await user.click(screen.getByRole('button', { name: /edit project/i }));
      await user.click(within(screen.getByRole('radiogroup', { name: 'LCA status' })).getByRole('radio', { name: 'Full' }));
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(savedProject()).toHaveProperty('lcaStatus', undefined);
    });

    it('moves the LCA status with the arrow keys', async () => {
      const user = userEvent.setup();
      useStore.setState({ prismProjects: [TAGGED] });
      render(<ProjectDetailView projectId="proj-1" />);
      await user.click(screen.getByRole('button', { name: /edit project/i }));
      const radios = within(screen.getByRole('radiogroup', { name: 'LCA status' })).getAllByRole('radio');
      expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1, -1]);
      radios[0]!.focus();
      await user.keyboard('{ArrowRight}');
      expect(radios[1]).toHaveFocus();
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(savedProject()).toHaveProperty('lcaStatus', 'preliminary');
    });

    it('points to /strategy from read mode when the portfolio has no objectives, and keeps edit mode on the page', async () => {
      withOkrs([]);
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);
      const okrs = screen.getByText('OKRs', { selector: 'dt' }).nextElementSibling as HTMLElement;
      expect(okrs).toHaveTextContent('No objectives yet.');
      expect(within(okrs).getByRole('link', { name: 'Add one on the Strategy page' })).toHaveAttribute('href', '/strategy');

      // In edit mode a link would leave the form and drop its unsaved edits.
      await user.click(screen.getByRole('button', { name: /edit project/i }));
      const field = screen.getByRole('group', { name: 'OKRs' });
      expect(within(field).getByText('No objectives yet.')).toBeInTheDocument();
      expect(within(field).queryByRole('link')).toBeNull();
    });

    it('shows an objective served through a key result alone as selected, with its row, and lets it be cleared', async () => {
      const user = userEvent.setup();
      useStore.setState({ prismProjects: [{ ...BASE_PROJECT, keyResultIds: ['a-kr-1'] }] });
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      const objectives = screen.getByRole('group', { name: 'OKRs' });
      expect(within(objectives).getByRole('button', { name: 'Grow circular sales' })).toHaveAttribute('aria-pressed', 'true');
      const results = screen.getByRole('group', { name: 'Grow circular sales: key results' });
      expect(within(results).getByRole('button', { name: 'Recycled-content sales' })).toHaveAttribute('aria-pressed', 'true');
      await user.click(within(objectives).getByRole('button', { name: 'Grow circular sales' }));
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect([savedProject().okrIds, savedProject().keyResultIds]).toEqual([undefined, undefined]);
    });

    it("shows a selected objective's key results under it and saves the one picked", async () => {
      const user = userEvent.setup();
      const { container } = render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      expect(screen.queryByRole('group', { name: 'Qualify faster: key results' })).toBeNull();
      const results = screen.getByRole('group', { name: 'Grow circular sales: key results' });
      await user.click(within(results).getByRole('button', { name: 'Certified grades' }));
      expect(within(results).getByRole('button', { name: 'Certified grades' })).toHaveAttribute('aria-pressed', 'true');
      expect(await axe(container)).toHaveNoViolations();
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(savedProject()).toMatchObject({ okrIds: ['okr-a'], keyResultIds: ['a-kr-2'] });
    });

    it("clears an objective's key results when the objective is deselected", async () => {
      const user = userEvent.setup();
      useStore.setState({ prismProjects: [{ ...TAGGED, okrIds: ['okr-a', 'okr-b'], keyResultIds: ['a-kr-1', 'kr-gone'] }] });
      render(<ProjectDetailView projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: /edit project/i }));
      await user.click(within(screen.getByRole('group', { name: 'OKRs' })).getByRole('button', { name: 'Grow circular sales' }));
      expect(screen.queryByRole('group', { name: 'Grow circular sales: key results' })).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Save' }));

      // An id that matches no key result is left as it was.
      expect(savedProject()).toMatchObject({ okrIds: ['okr-b'], keyResultIds: ['kr-gone'] });
    });

    it('lists each objective with the key results the project serves', () => {
      useStore.setState({ prismProjects: [{ ...TAGGED, okrIds: ['okr-a', 'okr-b'], keyResultIds: ['a-kr-1'] }] });
      render(<ProjectDetailView projectId="proj-1" />);
      expect(screen.getByText('OKRs', { selector: 'dt' }).nextElementSibling).toHaveTextContent(
        'Grow circular sales (Recycled-content sales) · Qualify faster',
      );
    });
  });

  // Card titles were styled divs, and an unset date read "Not set".
  it('titles its cards as sections, and shows — for an unset date', () => {
    render(<ProjectDetailView projectId="proj-1" />);

    for (const name of ['Schedule', 'Details', 'Risks and Assumptions', 'Gate Reviews']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
    expect(fact('Target launch')).toBe('—');
    expect(screen.queryByText('Not set')).toBeNull();
  });

  it('lists the gates that have a planned date, and one line when none has', () => {
    const { unmount } = render(<ProjectDetailView projectId="proj-1" />);
    expect(fact('Planned gate dates')).toBe('—');
    expect(screen.queryByText(/^Gate \d planned for$/)).toBeNull();
    unmount();
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, projectedGateDates: { '3': '2026-01-15', '5': '2027-05-01' } }] });
    render(<ProjectDetailView projectId="proj-1" />);
    // Gate 3 is behind it: its plan is history.
    expect(screen.getAllByText(/^Gate \d planned for$/).map((term) => term.textContent)).toEqual(['Gate 5 planned for']);
    expect(fact('Gate 5 planned for')).toBe('May 1, 2027');
  });

  it('shows the key dates on their own day west of UTC', () => {
    vi.stubEnv('TZ', 'America/New_York');
    try {
      useStore.setState({ prismProjects: [{ ...BASE_PROJECT, nextGateDate: '2027-03-10', targetLaunchDate: '2027-06-01' }] });
      render(<ProjectDetailView projectId="proj-1" />);
      expect(fact('Next gate review')).toBe('Mar 10, 2027');
      expect(fact('Target launch')).toBe('Jun 1, 2027');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  describe('what only sample data had', () => {
    // Radix Select calls these, and jsdom lacks them.
    beforeAll(() => {
      Element.prototype.hasPointerCapture = () => false;
      Element.prototype.releasePointerCapture = () => undefined;
      Element.prototype.scrollIntoView = () => undefined;
    });
    const saved = () => (useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>).mock.calls[0]![1] as Partial<PrismProject>;
    const edit = async () => {
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);
      await user.click(screen.getByRole('button', { name: 'Edit project' }));
      return user;
    };
    const pick = async (user: Awaited<ReturnType<typeof edit>>, field: string, option: string) => {
      await user.click(screen.getByRole('combobox', { name: field }));
      await user.click(screen.getByRole('option', { name: option }));
    };

    it('takes both newness ratings, the customer evidence and a stakeholder', async () => {
      const user = await edit();
      await pick(user, 'Technology newness', 'New to us');
      await pick(user, 'Market newness', 'Familiar: known, not sold to');
      await user.type(screen.getByRole('textbox', { name: /^What customers said/ }), ' Three converters asked for a drop-in grade. ');
      await user.click(screen.getByRole('button', { name: 'Add Stakeholder' }));
      await user.type(screen.getByLabelText('Stakeholder 1 name'), 'Plant manager');
      await pick(user, 'Stakeholder 1 influence', 'High');
      // Added and never named: not a stakeholder.
      await user.click(screen.getByRole('button', { name: 'Add Stakeholder' }));
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(saved()).toMatchObject({
        technologyNewness: 'new',
        marketNewness: 'familiar',
        vocEvidenceNotes: 'Three converters asked for a drop-in grade.',
        stakeholders: [{ name: 'Plant manager', influence: 'high' }],
      });
      expect(saved().stakeholders).toHaveLength(1);
    });

    it('takes a planned date for each gate ahead that the process holds, and keeps the plan of a passed one', async () => {
      useStore.setState({ prismProjects: [{ ...BASE_PROJECT, projectedGateDates: { '3': '2026-01-15', '5': '2027-05-01' } }] });
      const user = await edit();
      expect(screen.queryByLabelText('Gate 3 Planned For')).toBeNull();
      fireEvent.change(screen.getByLabelText('Gate 4 Planned For'), { target: { value: '2026-09-01' } });
      fireEvent.change(screen.getByLabelText('Gate 5 Planned For'), { target: { value: '' } });
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(saved().projectedGateDates).toEqual({ '3': '2026-01-15', '4': '2026-09-01' });
    });

    it('takes the start date, and refuses a launch before it', async () => {
      const user = await edit();
      fireEvent.change(screen.getByLabelText('Start Date'), { target: { value: '2025-06-01' } });
      fireEvent.change(screen.getByLabelText('Target Launch Date'), { target: { value: '2025-05-01' } });
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(screen.getByRole('alert')).toHaveTextContent('The launch is before the start date');
      expect(useStore.getState().updatePrismProject).not.toHaveBeenCalled();

      fireEvent.change(screen.getByLabelText('Target Launch Date'), { target: { value: '2027-05-01' } });
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(saved()).toMatchObject({ startDate: '2025-06-01', targetLaunchDate: '2027-05-01' });
    });

    // "27" typed in a date field arrives as the year 27, and was stored so.
    it.each(['Start Date', 'Next Gate Review', 'Target Launch Date', 'Gate 4 Planned For'])('refuses the year 27 in %s', async (field) => {
      const user = await edit();
      fireEvent.change(screen.getByLabelText(field), { target: { value: '0027-01-15' } });
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(screen.getByLabelText(field)).toHaveAccessibleDescription('Enter a year from 2000 to 2099');
      expect(useStore.getState().updatePrismProject).not.toHaveBeenCalled();
    });

    it('refuses a gate planned before an earlier one', async () => {
      const user = await edit();
      fireEvent.change(screen.getByLabelText('Gate 4 Planned For'), { target: { value: '2027-05-01' } });
      fireEvent.change(screen.getByLabelText('Gate 5 Planned For'), { target: { value: '2027-04-30' } });
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(screen.getByLabelText('Gate 5 Planned For')).toHaveAccessibleDescription('Gate 5 is planned before Gate 4');
      expect(useStore.getState().updatePrismProject).not.toHaveBeenCalled();
    });

    it('saves a TRL as not set', async () => {
      const user = await edit();
      await pick(user, 'TRL (Technology Readiness Level, 1-9)', 'Not set');
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(saved()).toHaveProperty('trl', undefined);
    });

    it('opens at the field a link asks for, once, and only for a role that may edit', () => {
      window.history.replaceState(null, '', '/pipeline/proj-1?edit=technology-newness');
      const { unmount } = render(<ProjectDetailView projectId="proj-1" />);
      expect(screen.getByRole('combobox', { name: 'Technology newness' })).toHaveFocus();
      // Spent: a reload shows the project.
      expect(window.location.search).toBe('');
      unmount();

      window.history.replaceState(null, '', '/pipeline/proj-1?edit=technology-newness');
      useStore.setState({ viewerRole: 'viewer' });
      onTestFinished(() => useStore.setState({ viewerRole: null }));
      render(<ProjectDetailView projectId="proj-1" />);
      expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    });

    it('saves what was changed in a form a link opened', async () => {
      window.history.replaceState(null, '', '/pipeline/proj-1?edit=name');
      const user = userEvent.setup();
      render(<ProjectDetailView projectId="proj-1" />);
      fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'Renamed' } });
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(useStore.getState().updatePrismProject).toHaveBeenCalledExactlyOnceWith('proj-1', { name: 'Renamed' });
    });

    it('lets a project that came without a sponsor, as a promoted idea does, save without one', async () => {
      useStore.setState({ prismProjects: [{ ...BASE_PROJECT, sponsor: '' }] });
      const user = await edit();
      await user.click(screen.getByRole('button', { name: 'Save' }));
      expect(savedProject()).toMatchObject({ sponsor: '' });
    });
  });

  it('shows the customer qualification card for the project', () => {
    render(<ProjectDetailView projectId="proj-1" />);
    expect(screen.getByText('Customer qualification for proj-1')).toBeInTheDocument();
  });

  it('shows no ECV value or trend at Gate 1', () => {
    const roboPicker = DEMO_PROJECTS.find((p) => p.id === 'proj-robo-picker')!;
    useStore.setState({
      prismProjects: [{
        ...roboPicker,
        id: 'proj-1',
        stage: 'discovery',
        gateNumber: 1,
        financials: calculateAllFinancials(roboPicker.financials, 1),
      }],
    });

    render(<ProjectDetailView projectId="proj-1" />);

    expect(figure('ECV')).toBe('—');
    expect(figure('PI')).toBe('—');
    expect(figure('Chance of a gain')).toBe('—');
    expect(screen.getByText('Too early at Gate 1')).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Canvas-incomplete badge surfaces near GateReviewsSection
  // -------------------------------------------------------------------------

  it('shows "Brief incomplete" badge near Gate Reviews when canvas missing required fields at current gate', () => {
    useStore.setState({
      prismProjects: [applyPatch({ ...BASE_PROJECT }, { canvas: undefined })],
    });
    // Default canvas is undefined → scope='undefined-canvas' → NO badge.
    // Now set a partial canvas at Gate 3 → 4 fields missing.
    useStore.setState({
      prismProjects: [
        {
          ...BASE_PROJECT,
          canvas: { productDescription: 'X', targetMarket: '', valueProposition: '', technicalApproach: '', competitiveLandscape: '' },
        },
      ],
    });
    render(<ProjectDetailView projectId="proj-1" />);

    expect(screen.getByText(/Brief incomplete \(\d\/\d\)/)).toBeInTheDocument();
  });

  it('shows "Brief complete" badge when all required fields filled at current gate', () => {
    useStore.setState({
      prismProjects: [
        {
          ...BASE_PROJECT,
          canvas: {
            productDescription: 'P',
            targetMarket: 'T',
            valueProposition: 'V',
            technicalApproach: 'TA',
            competitiveLandscape: 'CL',
          },
        },
      ],
    });
    render(<ProjectDetailView projectId="proj-1" />);

    expect(screen.getByText('Brief complete for Gate 4')).toBeInTheDocument();
  });

  it('says no brief is complete at Gate 1, which asks for none of its sections', () => {
    useStore.setState({
      prismProjects: [
        {
          ...BASE_PROJECT,
          stage: 'discovery',
          gateNumber: 1,
          canvas: { productDescription: 'X', targetMarket: '', valueProposition: '', technicalApproach: '', competitiveLandscape: '' },
        },
      ],
    });
    render(<ProjectDetailView projectId="proj-1" />);
    expect(screen.queryByText(/Brief (in)?complete/)).toBeNull();
  });

  it('shows neither badge for unsupported track (technology-development)', () => {
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, trackType: 'technology-development' }],
    });
    render(<ProjectDetailView projectId="proj-1" />);

    expect(screen.queryByText(/Brief incomplete/)).toBeNull();
    expect(screen.queryByText(/Brief complete/)).toBeNull();
  });

  it('prompts for a post-launch review only while one is due', async () => {
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, stage: 'post-launch', postLaunchReviewComplete: false }],
    });
    const { unmount } = render(<ProjectDetailView projectId="proj-1" />);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Complete Post-Launch Review' }));
    expect(screen.getByRole('dialog', { name: 'Post-Launch Review' })).toBeInTheDocument();
    unmount();

    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, stage: 'launch', postLaunchReviewComplete: false }] });
    render(<ProjectDetailView projectId="proj-1" />);
    expect(screen.queryByText('Post-launch review due.')).toBeNull();
  });
});
