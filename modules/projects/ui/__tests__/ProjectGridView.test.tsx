import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi, beforeEach, onTestFinished } from 'vitest';
import { PS_DISCLAIMER, PS_PRISM_LABEL } from '@/modules/prism/model';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import type { KillReason, PrismProject } from '@/modules/projects/model/prism-project';
import type { GateReviewRecord } from '@/modules/gates/model';
import { calculateAllFinancials } from '@/modules/financials/model';
import { TERMS } from '@/shared/lib/terms';

// Mock next/navigation
const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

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
import type { SortDirection, SortField } from '../pipeline-view';

/** The table with its sort held as the page holds it. */
function Grid({ projects }: { projects: PrismProject[] }) {
  const [sort, setSort] = useState<[SortField, SortDirection]>(['name', 'asc']);
  return <ProjectGridView projects={projects} sort={sort[0]} direction={sort[1]} onSort={(...next) => setSort(next)} />;
}

/** A project's row, by its link. */
const rowOf = (name: string) => screen.getByRole('link', { name }).closest('tr')!;
const names = () => screen.getAllByRole('row').slice(1).map((row) => within(row).getByRole('link').textContent);

describe('ProjectGridView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders all projects in a table', () => {
    render(
      <Grid projects={mockProjects} />,
    );

    expect(screen.getByText('Alpha Project')).toBeInTheDocument();
    expect(screen.getByText('Beta Project')).toBeInTheDocument();
  });

  it('renders all column headers', () => {
    render(
      <Grid projects={mockProjects} />,
    );

    for (const label of ['Name', 'Stage', 'Innovation Type', 'Status', 'TRL', 'PRISM Score', 'Ps (PRISM estimate)', 'ECV', 'PI']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('tells the five statuses, and the two kills that go on elsewhere, apart by icon and word, not by color alone', () => {
    const at = (status: PrismProject['status'], killReason?: KillReason) => ({ status, ...(killReason && { killReason }) });
    const states = [at('active'), at('on-hold'), at('red-flag'), at('killed'), at('completed'), at('killed', 'licensed-out'), at('killed', 'spun-out'), at('killed', 'market')];
    render(<Grid projects={states.map((state, i) => ({ ...mockProjects[0]!, id: `p-${i}`, name: `Number ${i}`, ...state }))} />);

    const badges = states.map((_state, i) => {
      const badge = within(rowOf(`Number ${i}`)).getAllByRole('cell')[3]!.firstElementChild!;
      return { word: badge.textContent, icon: badge.querySelector('svg')!.innerHTML };
    });
    expect(badges.map(({ word }) => word)).toEqual(['Active', 'On Hold', 'Red Flag', 'Killed', 'Completed', 'Licensed out', 'Spun out', 'Killed']);
    expect(new Set(badges.map(({ icon }) => icon)).size).toBe(7);
  });

  it('makes the name a link, and a click elsewhere on the row a shortcut to it', async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    onTestFinished(() => open.mockRestore());
    render(<Grid projects={mockProjects} />);
    expect(screen.getByRole('link', { name: 'Alpha Project' })).toHaveAttribute('href', '/pipeline/p1');

    const cell = within(rowOf('Alpha Project')).getByText('72.5');
    await user.click(cell);
    expect(push).toHaveBeenCalledExactlyOnceWith('/pipeline/p1');
    await user.keyboard('{Control>}');
    await user.click(cell);
    await user.keyboard('{/Control}');
    expect(open).toHaveBeenCalledExactlyOnceWith('/pipeline/p1', '_blank', 'noopener');
    expect(push).toHaveBeenCalledOnce();
  });

  it('shows PRISM score and Ps for evaluated projects, — for unevaluated', () => {
    render(
      <Grid projects={mockProjects} />,
    );

    // Alpha has evaluation
    const alphaRow = rowOf('Alpha Project');
    expect(within(alphaRow).getByText('72.5')).toBeInTheDocument();
    expect(within(alphaRow).getByText('66%')).toBeInTheDocument();

    // Beta has no evaluation
    const betaRow = rowOf('Beta Project');
    expect(within(betaRow).getAllByText('—').length).toBeGreaterThanOrEqual(2); // PRISM Score and Ps
    expect(within(betaRow).queryByText('--')).not.toBeInTheDocument();
  });

  it('marks a negative ECV with an icon and a word, and a positive one with neither', () => {
    render(<Grid projects={mockProjects} />);
    const ecv = (name: string) => within(rowOf(name)).getAllByRole('cell')[7]!;

    expect(ecv('Alpha Project')).toHaveTextContent(/^\$1K$/);
    expect(ecv('Alpha Project').querySelector('svg')).toBeNull();
    expect(ecv('Beta Project')).toHaveTextContent('-$150Negative');
    expect(ecv('Beta Project').querySelector('svg')).not.toBeNull();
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
        <Grid projects={mockProjects} />,
      );

      const row = rowOf('Gate One Project');
      expect(within(row).queryByText('Negative')).toBeNull();
      expect(within(row).getAllByText('—').length).toBeGreaterThanOrEqual(2);
      expect(within(row).queryByText('--')).not.toBeInTheDocument();
    } finally {
      mockProjects.pop();
    }
  });

  it('shows — for the ECV of a project with nothing modelled yet, and no trend icon for an ECV of 0', () => {
    const alpha = mockProjects[0]!;
    const blank = { devCost: 0, commercializationCost: 0, validationCost: 0, feasibilityCost: 0, cashFlows: [], ecv: 0 };
    const projects: PrismProject[] = [
      { ...alpha, id: 'new', name: 'New Project', financials: { ...alpha.financials, ...blank } },
      { ...alpha, id: 'zero', name: 'Zero Project', financials: { ...alpha.financials, ecv: 0 } },
    ];
    render(<Grid projects={projects} />);

    const fresh = rowOf('New Project');
    expect(within(fresh).queryByText('$0')).toBeNull();
    expect(within(fresh).getAllByRole('cell')[7]).toHaveTextContent('—');

    const zero = rowOf('Zero Project');
    expect(within(zero).getByText('$0')).toBeInTheDocument();
    expect(within(zero).queryByText('Negative')).toBeNull();
  });

  it('marks an AI-adoption project RAPID, with its RAPID stage and no innovation type or TRL', async () => {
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
        <Grid projects={mockProjects} />,
      );

      const row = rowOf('Formulation Copilot');
      const badge = within(row).getByText('RAPID');
      expect(badge.querySelector('svg')).not.toBeNull();
      expect(within(row).getAllByRole('cell')[1]).toHaveTextContent('Acquisition and Testing (Stage 2)');
      // Innovation type, TRL, PRISM score, Ps, ECV and PI: PRISM does not score an AI tool.
      expect(within(row).getAllByText('—')).toHaveLength(6);
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      mockProjects.pop();
    }
  });

  it('does not contain any kanban-related elements', () => {
    const { container } = render(
      <Grid projects={mockProjects} />,
    );

    // No kanban text or kanban-related elements
    expect(container.textContent).not.toContain('Kanban');
    expect(container.textContent).not.toContain('kanban');
  });

  it('sorts by clicking column headers', async () => {
    const user = userEvent.setup();
    render(
      <Grid projects={mockProjects} />,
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
    render(<Grid projects={projects} />);

    const partialRow = rowOf('Partial Project');
    expect(within(partialRow).getByText('4 of 7')).toBeInTheDocument();
    expect(within(partialRow).getByText('—')).toBeInTheDocument();

    await user.click(screen.getByText('PRISM Score'));
    expect(names()).toEqual(['Low Project', 'Alpha Project', 'Partial Project']);
    await user.click(screen.getByText('PRISM Score'));
    expect(names()).toEqual(['Alpha Project', 'Low Project', 'Partial Project']);
    await user.click(screen.getByText('Ps (PRISM estimate)'));
    expect(names()).toEqual(['Low Project', 'Alpha Project', 'Partial Project']);
  });

  it('sorts Stage in process order, and a missing ECV or PI last both ways', async () => {
    const user = userEvent.setup();
    const alpha = mockProjects[0]!;
    const { productivityIndex: _pi, ...noPi } = alpha.financials;
    const projects: PrismProject[] = [
      { ...alpha, id: 's', name: 'Scoping One', stage: 'scoping', gateNumber: 1, financials: { ...noPi, ecv: null } },
      { ...alpha, id: 'pl', name: 'Post One', stage: 'post-launch', gateNumber: 5, financials: { ...alpha.financials, ecv: 50, productivityIndex: 0.5 } },
      { ...alpha, id: 'bc', name: 'Case One', stage: 'business-case', gateNumber: 2, financials: { ...alpha.financials, ecv: -10, productivityIndex: -0.1 } },
      { ...alpha, id: 'd', name: 'Discovery One', stage: 'discovery', gateNumber: 1, financials: { ...noPi, ecv: null } },
    ];
    render(<Grid projects={projects} />);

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

  it('sorts a PI per person-day last both ways, with its unit, and never above one per dollar', async () => {
    const user = userEvent.setup();
    const alpha = mockProjects[0]!;
    const withPi = (name: string, financials: Partial<PrismProject['financials']>): PrismProject => ({ ...alpha, id: name, name, financials: { ...alpha.financials, ...financials } });
    const { productivityIndex: _pi, ...noPi } = alpha.financials;
    const projects = [
      withPi('Days', { resourcesRemainingUnit: 'person-days', productivityIndex: 2225 }),
      // More is to come in Development, and it counts as free.
      withPi('Overspent', { productivityIndex: 40, actualCostByStage: { development: 601 } }),
      withPi('High', { productivityIndex: 15.51 }),
      { ...alpha, id: 'Paid', name: 'Paid', financials: { ...noPi, resourcesRemaining: 0 } },
      withPi('Low', { productivityIndex: 0.62 }),
      { ...alpha, id: 'Paid too', name: 'Paid too', financials: { ...noPi, resourcesRemaining: 0 } },
    ];
    render(<Grid projects={projects} />);
    await user.click(screen.getByRole('button', { name: 'PI' }));
    expect(names()).toEqual(['Low', 'High', 'Paid', 'Paid too', 'Days', 'Overspent']);
    await user.click(screen.getByRole('button', { name: 'PI' }));
    expect(names()).toEqual(['Paid', 'Paid too', 'High', 'Low', 'Days', 'Overspent']);
    const pi = (name: string) => within(rowOf(name)).getAllByRole('cell').at(-1)!;
    expect(pi('Days')).toHaveTextContent('2225.00per person-day');
    expect(pi('Overspent')).toHaveTextContent('40.00over estimate');
    expect(pi('High')).toHaveTextContent(/^15\.51$/);
    expect(pi('Paid')).toHaveTextContent('Fully paid');
  });

  it('flags a row whose MRL lags its TRL by 2 or more, with an icon', async () => {
    const alpha = mockProjects[0]!;
    const projects = [
      { ...alpha, id: 'lag', name: 'Lagging Project', trl: 6, mrl: 4 },
      { ...alpha, id: 'close', name: 'Close Project', trl: 7, mrl: 6 },
    ];
    const { container } = render(<Grid projects={projects} />);

    const flag = within(rowOf('Lagging Project')).getByText('MRL lags TRL by 2');
    expect(flag.querySelector('svg')).not.toBeNull();
    expect(within(rowOf('Close Project')).queryByText(/MRL lags TRL/)).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("flags a row with an overdue gate condition, with an icon", () => {
    render(<Grid projects={[...mockProjects, { ...mockProjects[0]!, id: 'conditional', name: 'Conditional Project' }]} />);
    const flag = within(rowOf('Conditional Project')).getByText('1 condition overdue');
    expect(flag.querySelector('svg')).not.toBeNull();
    expect(screen.getAllByText(/condition/)).toHaveLength(1);
  });

  it('shows the sort icon on the sorted column alone, at its full size in a wrapping header too', async () => {
    const user = userEvent.setup();
    render(<Grid projects={mockProjects} />);
    await user.click(screen.getByRole('button', { name: 'Ps (PRISM estimate)' }));
    const icons = screen.getAllByRole('columnheader').flatMap((header) => [...within(header).getAllByRole('button')[0]!.querySelectorAll('svg')]);
    expect(icons).toHaveLength(1);
    expect(icons[0]).toHaveClass('shrink-0');
    expect(screen.getByRole('columnheader', { name: 'Ps (PRISM estimate)' })).toContainElement(icons[0] as unknown as HTMLElement);
  });

  it('sorts from the keyboard: each header holds a button, and its info is a button of its own', async () => {
    const user = userEvent.setup();
    render(
      <Grid projects={mockProjects} />,
    );

    const sort = screen.getByRole('button', { name: 'PRISM Score' });
    sort.focus();
    await user.keyboard('{Enter}');

    expect(screen.getByRole('columnheader', { name: /PRISM Score/ })).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getByRole('button', { name: 'About PRISM Score' })).toBeInTheDocument();
    expect(sort).not.toContainElement(screen.getByRole('button', { name: 'About PRISM Score' }));
  });

  it('a tap or a click on a column\'s info opens its tooltip and keeps it open', async () => {
    const user = userEvent.setup();
    render(<Grid projects={mockProjects} />);
    const about = screen.getByRole('button', { name: 'About PRISM Score' });

    await user.pointer({ keys: '[TouchA]', target: about });
    expect(await screen.findByRole('tooltip')).toHaveTextContent(TERMS.PRISM);

    await user.pointer({ keys: '[TouchA]', target: about });
    expect(about).toHaveAttribute('data-state', 'closed');

    await user.click(about);
    expect(about).toHaveAttribute('data-state', expect.stringMatching(/open/));
  });

  // AGENTS.md: show the Ps disclaimer near any Ps (UX review 2026-12-15: the column's info had its own text).
  it('the Ps column\'s info carries the Ps disclaimer', async () => {
    const user = userEvent.setup();
    render(<Grid projects={mockProjects} />);
    await user.click(screen.getByRole('button', { name: `About ${PS_PRISM_LABEL}` }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(PS_DISCLAIMER);
  });

  it('passes vitest-axe accessibility check', async () => {
    const { container } = render(
      <Grid projects={mockProjects} />,
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
