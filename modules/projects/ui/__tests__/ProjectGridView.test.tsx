import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { PS_DISCLAIMER, PS_PRISM_LABEL } from '@/modules/prism/model';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { GateReviewRecord } from '@/modules/gates/model';
import { calculateAllFinancials } from '@/modules/financials/model';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

// We need to mock the store. Build a minimal mock that returns prismProjects.
const mockProjects: PrismProject[] = [
  {
    id: 'p1',
    portfolioId: 'demo',
    name: 'Alpha Project',
    description: 'First test project',
    stage: 'development' as const,
    gateNumber: 3,
    innovationType: 'incremental' as const,
    status: 'active' as const,
    trl: 5,
    processVariant: 'full' as const,
    trackType: 'commercial' as const,
    sponsor: 'Sponsor A',
    lead: 'Lead A',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [
      {
        id: 'e1',
        projectId: 'p1',
        name: 'Baseline',
        mode: 'individual' as const,
        raters: [],
        raterScores: [],
        calculations: {
          mainScores: {},
          scoredCriteria: 7,
          totalScore: 72.5,
          ps: 66,
          psModel: 'lookup' as const,
        },
        createdAt: '2025-01-01T00:00:00Z',
        updatedAt: '2025-01-01T00:00:00Z',
      },
    ],
    financials: {
      devCost: 600,
      commercializationCost: 500,
      validationCost: 700,
      feasibilityCost: 100,
      discountRate: 0.05,
      cashFlows: [],
      probabilityFeasibilitySuccess: 0.5,
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.8,
      probabilityCommercialSuccess: 0.6,
      resourcesRemaining: 500,
      resourcesRemainingUnit: 'dollars' as const,
      pv: 8000,
      ecv: 1112.5,
      productivityIndex: 2.23,
    },
    tags: [],
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
  },
  {
    id: 'p2',
    portfolioId: 'demo',
    name: 'Beta Project',
    description: 'Second test project',
    stage: 'testing' as const,
    gateNumber: 4,
    innovationType: 'transformational' as const,
    status: 'killed' as const,
    trl: 3,
    processVariant: 'lite' as const,
    trackType: 'commercial' as const,
    sponsor: 'Sponsor B',
    lead: 'Lead B',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    financials: {
      devCost: 200,
      commercializationCost: 100,
      validationCost: 50,
      feasibilityCost: 50,
      discountRate: 0.05,
      cashFlows: [],
      probabilityFeasibilitySuccess: 0.5,
      probabilityDevelopmentSuccess: 0.5,
      probabilityValidationSuccess: 0.5,
      probabilityCommercialSuccess: 0.5,
      resourcesRemaining: 100,
      resourcesRemainingUnit: 'dollars' as const,
      pv: 1000,
      ecv: -150,
    },
    tags: [],
    createdAt: '2025-02-01T00:00:00Z',
    updatedAt: '2025-02-01T00:00:00Z',
  },
];

// One Conditional Go, its condition long overdue, on a project only the badge test renders.
const mockReviews: GateReviewRecord[] = [
  {
    id: 'g3', projectId: 'conditional', gateNumber: 3, reviewDate: '2020-01-01', attendees: [], deliverables: [],
    decision: 'conditional-go', rationale: 'Go, on a condition.', mustMeet: [], shouldMeet: [],
    conditions: [{ id: 'c1', text: 'Plant trial at the converter', owner: 'Priya', dueDate: '2020-06-30' }],
    createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z',
  },
];

vi.mock('@/composition/store', () => ({
  useStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({ prismProjects: mockProjects, gateReviews: mockReviews, isGateReviewsHydrated: true, loadGateReviews: () => Promise.resolve() }),
}));

import { ProjectGridView } from '../ProjectGridView';

describe('ProjectGridView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders all projects in a table', () => {
    render(
      <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
    );

    expect(screen.getByText('Alpha Project')).toBeInTheDocument();
    expect(screen.getByText('Beta Project')).toBeInTheDocument();
  });

  it('renders all column headers', () => {
    render(
      <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
    );

    for (const label of ['Name', 'Stage', 'Innovation Type', 'Status', 'TRL', 'PRISM Score', 'Ps (PRISM estimate)', 'ECV', 'PI']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('displays StatusBadge with icon for project status (never color-only)', () => {
    render(
      <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
    );

    // Active project has a status badge with an SVG icon
    const activeRow = screen.getByText('Alpha Project').closest('tr')!;
    const activeBadge = within(activeRow).getByText('Active');
    const svg = activeBadge.closest('div')?.querySelector('svg');
    expect(svg).toBeInTheDocument();

    // Killed project also has icon
    const killedRow = screen.getByText('Beta Project').closest('tr')!;
    const killedBadge = within(killedRow).getByText('Killed');
    const killedSvg = killedBadge.closest('div')?.querySelector('svg');
    expect(killedSvg).toBeInTheDocument();
  });

  it('shows PRISM score and Ps for evaluated projects, — for unevaluated', () => {
    render(
      <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
    );

    // Alpha has evaluation
    const alphaRow = screen.getByText('Alpha Project').closest('tr')!;
    expect(within(alphaRow).getByText('72.5')).toBeInTheDocument();
    expect(within(alphaRow).getByText('66%')).toBeInTheDocument();

    // Beta has no evaluation
    const betaRow = screen.getByText('Beta Project').closest('tr')!;
    expect(within(betaRow).getAllByText('—').length).toBeGreaterThanOrEqual(2); // PRISM Score and Ps
    expect(within(betaRow).queryByText('--')).not.toBeInTheDocument();
  });

  it('color-codes positive ECV green and negative ECV red (with icon)', () => {
    render(
      <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
    );

    // Positive ECV — green with TrendingUp icon
    const alphaRow = screen.getByText('Alpha Project').closest('tr')!;
    const positiveIcon = within(alphaRow).getByLabelText('positive');
    expect(positiveIcon).toBeInTheDocument();

    // Negative ECV — red with TrendingDown icon
    const betaRow = screen.getByText('Beta Project').closest('tr')!;
    const negativeIcon = within(betaRow).getByLabelText('negative');
    expect(negativeIcon).toBeInTheDocument();
  });

  it('shows — for ECV and PI at Gate 1, with no trend icon', () => {
    mockProjects.push({
      ...mockProjects[0]!,
      id: 'p-gate1',
      name: 'Gate One Project',
      gateNumber: 1,
      financials: calculateAllFinancials(mockProjects[0]!.financials, 1),
    });
    try {
      render(
        <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
      );

      const row = screen.getByText('Gate One Project').closest('tr')!;
      expect(within(row).queryByLabelText('positive')).toBeNull();
      expect(within(row).queryByLabelText('negative')).toBeNull();
      expect(within(row).getAllByText('—').length).toBeGreaterThanOrEqual(2);
      expect(within(row).queryByText('--')).not.toBeInTheDocument();
    } finally {
      mockProjects.pop();
    }
  });

  it('shows — for the ECV of a project with nothing modelled yet, and no trend icon for an ECV of 0 (B-25)', () => {
    const alpha = mockProjects[0]!;
    const blank = { devCost: 0, commercializationCost: 0, validationCost: 0, feasibilityCost: 0, cashFlows: [], ecv: 0 };
    const projects: PrismProject[] = [
      { ...alpha, id: 'new', name: 'New Project', financials: { ...alpha.financials, ...blank } },
      { ...alpha, id: 'zero', name: 'Zero Project', financials: { ...alpha.financials, ecv: 0 } },
    ];
    render(<ProjectGridView projects={projects} onClearFilters={() => {}} />);

    const fresh = screen.getByText('New Project').closest('tr')!;
    expect(within(fresh).queryByText('$0')).toBeNull();
    expect(within(fresh).getAllByRole('cell')[7]).toHaveTextContent('—');
    expect(within(fresh).queryByLabelText('positive')).toBeNull();

    const zero = screen.getByText('Zero Project').closest('tr')!;
    expect(within(zero).getByText('$0')).toBeInTheDocument();
    expect(within(zero).queryByLabelText('positive')).toBeNull();
    expect(within(zero).queryByLabelText('negative')).toBeNull();
  });

  it('marks an AI-adoption project RAPID, with its RAPID stage and no innovation type or TRL (S-12)', async () => {
    const { productivityIndex: _pi, ...financials } = mockProjects[0]!.financials;
    mockProjects.push({
      ...mockProjects[0]!,
      id: 'p-ai',
      name: 'Formulation Copilot',
      stage: 'development',
      gateNumber: 2,
      trackType: 'ai-adoption',
      processVariant: 'rapid',
      financials: { ...financials, ecv: null },
    });
    try {
      const { container } = render(
        <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
      );

      const row = screen.getByText('Formulation Copilot').closest('tr')!;
      const badge = within(row).getByText('RAPID');
      expect(badge.querySelector('svg')).not.toBeNull();
      expect(within(row).getByText('Acquisition and Testing (Stage 2)')).toBeInTheDocument();
      // Innovation type, TRL, PRISM score, Ps, ECV and PI: PRISM does not score an AI tool (S-11).
      expect(within(row).getAllByText('—')).toHaveLength(6);
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      mockProjects.pop();
    }
  });

  it('shows empty state when no projects match', () => {
    render(
      <ProjectGridView projects={[]} onClearFilters={() => {}} />,
    );

    expect(screen.getByText('No projects match your filters')).toBeInTheDocument();
  });

  it('offers Clear filters in the empty state when the page can clear them (U-12)', async () => {
    const onClearFilters = vi.fn();
    render(<ProjectGridView projects={[]} onClearFilters={onClearFilters} />);

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClearFilters).toHaveBeenCalledOnce();
  });

  it('does not contain any kanban-related elements', () => {
    const { container } = render(
      <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
    );

    // No kanban text or kanban-related elements
    expect(container.textContent).not.toContain('Kanban');
    expect(container.textContent).not.toContain('kanban');
  });

  it('sorts by clicking column headers', async () => {
    const user = userEvent.setup();
    render(
      <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
    );

    // Default sort by name asc: Alpha first, Beta second
    const rows = screen.getAllByRole('row');
    // rows[0] is header
    expect(within(rows[1]!).getByText('Alpha Project')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Beta Project')).toBeInTheDocument();

    // Click Name header to reverse sort
    await user.click(screen.getByText('Name'));
    const rowsAfter = screen.getAllByRole('row');
    expect(within(rowsAfter[1]!).getByText('Beta Project')).toBeInTheDocument();
    expect(within(rowsAfter[2]!).getByText('Alpha Project')).toBeInTheDocument();
  });

  it('shows the scored count for a partly scored project and sorts it last both ways', async () => {
    const user = userEvent.setup();
    const alpha = mockProjects[0]!;
    const withPrism = (id: string, name: string, calculations: PrismProject['prismEvaluations'][number]['calculations']): PrismProject => ({
      ...alpha,
      id,
      name,
      prismEvaluations: [{ ...alpha.prismEvaluations[0]!, id: `e-${id}`, projectId: id, calculations }],
    });
    const projects = [
      withPrism('partial', 'Partial Project', { mainScores: { PA: 9 }, scoredCriteria: 4, totalScore: null, ps: null, psModel: 'lookup' }),
      alpha,
      withPrism('low', 'Low Project', { mainScores: {}, scoredCriteria: 7, totalScore: 40, ps: 28, psModel: 'lookup' }),
    ];
    render(<ProjectGridView projects={projects} onClearFilters={() => {}} />);
    const names = () => screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0]!.textContent);

    const partialRow = screen.getByText('Partial Project').closest('tr')!;
    expect(within(partialRow).getByText('4 of 7')).toBeInTheDocument();
    expect(within(partialRow).getByText('—')).toBeInTheDocument();

    await user.click(screen.getByText('PRISM Score'));
    expect(names()).toEqual(['Low Project', 'Alpha Project', 'Partial Project']);
    await user.click(screen.getByText('PRISM Score'));
    expect(names()).toEqual(['Alpha Project', 'Low Project', 'Partial Project']);
    await user.click(screen.getByText('Ps (PRISM estimate)'));
    expect(names()).toEqual(['Low Project', 'Alpha Project', 'Partial Project']);
  });

  it('sorts Stage in process order, and a missing ECV or PI last both ways (B-15)', async () => {
    const user = userEvent.setup();
    const alpha = mockProjects[0]!;
    const { productivityIndex: _pi, ...noPi } = alpha.financials;
    const projects: PrismProject[] = [
      { ...alpha, id: 's', name: 'Scoping One', stage: 'scoping', gateNumber: 1, financials: { ...noPi, ecv: null } },
      { ...alpha, id: 'pl', name: 'Post One', stage: 'post-launch', gateNumber: 5, financials: { ...alpha.financials, ecv: 50, productivityIndex: 0.5 } },
      { ...alpha, id: 'bc', name: 'Case One', stage: 'business-case', gateNumber: 2, financials: { ...alpha.financials, ecv: -10, productivityIndex: -0.1 } },
      { ...alpha, id: 'd', name: 'Discovery One', stage: 'discovery', gateNumber: 1, financials: { ...noPi, ecv: null } },
    ];
    render(<ProjectGridView projects={projects} onClearFilters={() => {}} />);
    const names = () => screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0]!.textContent);

    await user.click(screen.getByRole('button', { name: 'Stage' }));
    expect(names()).toEqual(['Discovery One', 'Scoping One', 'Case One', 'Post One']);
    await user.click(screen.getByRole('button', { name: 'Stage' }));
    expect(names()).toEqual(['Post One', 'Case One', 'Scoping One', 'Discovery One']);

    for (const column of ['ECV', 'PI']) {
      await user.click(screen.getByRole('button', { name: column }));
      expect(names().slice(0, 2)).toEqual(['Case One', 'Post One']);
      await user.click(screen.getByRole('button', { name: column }));
      expect(names().slice(0, 2)).toEqual(['Post One', 'Case One']);
    }
  });

  it('flags a row whose MRL lags its TRL by 2 or more, with an icon', async () => {
    const alpha = mockProjects[0]!;
    const projects = [
      { ...alpha, id: 'lag', name: 'Lagging Project', trl: 6, mrl: 4 },
      { ...alpha, id: 'close', name: 'Close Project', trl: 7, mrl: 6 },
    ];
    const { container } = render(<ProjectGridView projects={projects} onClearFilters={() => {}} />);

    const flag = within(screen.getByText('Lagging Project').closest('tr')!).getByText('MRL lags TRL by 2');
    expect(flag.querySelector('svg')).not.toBeNull();
    expect(within(screen.getByText('Close Project').closest('tr')!).queryByText(/MRL lags TRL/)).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("flags a row with an overdue gate condition, with an icon", () => {
    render(<ProjectGridView projects={[...mockProjects, { ...mockProjects[0]!, id: 'conditional', name: 'Conditional Project' }]} onClearFilters={() => {}} />);
    const flag = within(screen.getByText('Conditional Project').closest('tr')!).getByText('1 condition overdue');
    expect(flag.querySelector('svg')).not.toBeNull();
    expect(screen.getAllByText(/condition/)).toHaveLength(1);
  });

  it('keeps every sort icon its full size, in a wrapping header too (B-33)', async () => {
    const user = userEvent.setup();
    render(<ProjectGridView projects={mockProjects} onClearFilters={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Ps (PRISM estimate)' }));
    const icons = screen.getAllByRole('columnheader').map((header) => within(header).getAllByRole('button')[0]!.querySelector('svg')!);
    expect(icons).toHaveLength(9);
    for (const icon of icons) expect(icon).toHaveClass('shrink-0');
  });

  it('sorts from the keyboard: each header holds a button, and its info is a button of its own (U-02)', async () => {
    const user = userEvent.setup();
    render(
      <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
    );

    const sort = screen.getByRole('button', { name: 'PRISM Score' });
    sort.focus();
    await user.keyboard('{Enter}');

    expect(screen.getByRole('columnheader', { name: /PRISM Score/ })).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getByRole('button', { name: 'About PRISM Score' })).toBeInTheDocument();
    expect(sort).not.toContainElement(screen.getByRole('button', { name: 'About PRISM Score' }));
  });

  it('a tap or a click on a column\'s info opens its tooltip and keeps it open (U-09)', async () => {
    const user = userEvent.setup();
    render(<ProjectGridView projects={mockProjects} onClearFilters={() => {}} />);
    const about = screen.getByRole('button', { name: 'About PRISM Score' });

    await user.pointer({ keys: '[TouchA]', target: about });
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/7-criterion PRISM model/);

    await user.pointer({ keys: '[TouchA]', target: about });
    expect(about).toHaveAttribute('data-state', 'closed');

    await user.click(about);
    expect(about).toHaveAttribute('data-state', expect.stringMatching(/open/));
  });

  // AGENTS.md: show the Ps disclaimer near any Ps (UX review 2026-12-15: the column's info had its own text).
  it('the Ps column\'s info carries the Ps disclaimer', async () => {
    const user = userEvent.setup();
    render(<ProjectGridView projects={mockProjects} onClearFilters={() => {}} />);
    await user.click(screen.getByRole('button', { name: `About ${PS_PRISM_LABEL}` }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(PS_DISCLAIMER);
  });

  it('passes vitest-axe accessibility check', async () => {
    const { container } = render(
      <ProjectGridView projects={mockProjects} onClearFilters={() => {}} />,
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
