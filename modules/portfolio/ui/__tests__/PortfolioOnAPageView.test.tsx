import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PortfolioOnAPageView } from '../PortfolioOnAPageView';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject, StageGateStage } from '@/modules/projects/model';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

function project(overrides: Partial<PrismProject>): PrismProject {
  return { ...makeProject({ gate: 3 }), id: `p-${Math.random()}`, ...overrides };
}

describe('PortfolioOnAPageView', () => {
  it('renders empty-state when there are no projects', () => {
    render(<PortfolioOnAPageView projects={[]} />);
    expect(screen.getByText(/no projects yet/i)).toBeInTheDocument();
  });

  it('renders one row per open project with a header column for each stage', () => {
    render(
      <PortfolioOnAPageView
        projects={[
          project({ id: 'a', name: 'Alpha', stage: 'discovery' as StageGateStage }),
          project({ id: 'b', name: 'Beta', stage: 'development' as StageGateStage }),
        ]}
      />,
    );

    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Beta')).toBeInTheDocument();
    // Stage header row exists
    expect(screen.getByRole('columnheader', { name: /project/i })).toBeInTheDocument();
  });

  it('separates killed projects under a Killed sub-header', () => {
    render(
      <PortfolioOnAPageView
        projects={[
          project({ id: 'live', name: 'Alive Project', status: 'active' }),
          project({ id: 'dead', name: 'Dead Project', status: 'killed' }),
        ]}
      />,
    );
    expect(screen.getByText('Killed')).toBeInTheDocument();
    expect(screen.getByText('Dead Project')).toBeInTheDocument();
    expect(screen.getByLabelText('killed')).toBeInTheDocument();
  });

  it('names a licensed-out project so, in the killed group and not beside the open ones', () => {
    render(<PortfolioOnAPageView projects={[project({ id: 'sold', name: 'Sold Project', status: 'killed', killReason: 'licensed-out' })]} />);
    expect(screen.getByText('Killed')).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: /Sold Project/ })).toHaveTextContent('Sold Project Licensed out');
    expect(screen.queryByLabelText('killed')).toBeNull();
  });

  it('opens any project from the keyboard: each row is headed by a link to it', async () => {
    const { container } = render(
      <PortfolioOnAPageView
        projects={[
          project({ id: 'live', name: 'Alive Project', status: 'active' }),
          project({ id: 'dead', name: 'Dead Project', status: 'killed' }),
        ]}
      />,
    );
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Alive Project' })).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Alive Project' })).toHaveAttribute('href', '/pipeline/live');
    expect(screen.getByRole('link', { name: /Dead Project/ })).toHaveAttribute('href', '/pipeline/dead');
    expect(screen.getByRole('rowheader', { name: 'Alive Project' })).toBeInTheDocument();
    expect(container.querySelectorAll('td[scope]')).toHaveLength(0);
  });

  it('dims a killed row with a text token, not opacity, so its name keeps AA contrast', () => {
    render(<PortfolioOnAPageView projects={[project({ id: 'dead', name: 'Dead Project', status: 'killed' })]} />);
    const row = screen.getByRole('row', { name: /Dead Project/ });
    expect(row.className).not.toMatch(/opacity-/);
    expect(screen.getByRole('rowheader', { name: /Dead Project/ })).toHaveClass('text-muted-foreground');
  });

  it('writes the year in full: "Jun 26" could be a day', () => {
    render(<PortfolioOnAPageView projects={[project({ stage: 'development', stageChangedAt: '2026-06-15T12:00:00Z' })]} />);
    expect(screen.getByText('Jun 2026')).toBeInTheDocument();
  });

  it('marks past stages with a check icon', () => {
    render(
      <PortfolioOnAPageView
        projects={[
          project({ id: 'mid', name: 'Mid Project', stage: 'business-case' as StageGateStage }),
        ]}
      />,
    );
    // At least one "<stage> complete" indicator (past stages)
    const completeMarks = screen.getAllByLabelText(/complete/i);
    expect(completeMarks.length).toBeGreaterThan(0);
  });

  it('sorts open projects by innovationType then by stage order', () => {
    render(
      <PortfolioOnAPageView
        projects={[
          project({ id: '1', name: 'Z-Trans', innovationType: 'transformational', stage: 'discovery' as StageGateStage }),
          project({ id: '2', name: 'A-Adj', innovationType: 'adjacent', stage: 'discovery' as StageGateStage }),
          project({ id: '3', name: 'B-Adj-late', innovationType: 'adjacent', stage: 'development' as StageGateStage }),
        ]}
      />,
    );

    const rows = screen.getAllByRole('row');
    // First row is the header; data rows start at index 1.
    // Expected order after sort: A-Adj (adjacent/discovery), B-Adj-late (adjacent/development), Z-Trans (transformational/discovery)
    const dataRowText = rows.slice(1).map((r) => within(r).queryByRole('rowheader')?.textContent ?? r.textContent ?? '');
    const firstThree = dataRowText.slice(0, 3).join(' | ');
    expect(firstThree).toMatch(/A-Adj.*B-Adj-late.*Z-Trans/);
  });

  it('ticks a RAPID project’s past stages by their RAPID names, and never the scoping it skips', () => {
    render(<PortfolioOnAPageView projects={[project({ id: 'ai', name: 'Copilot', trackType: 'ai-adoption', processVariant: 'rapid', stage: 'testing', gateNumber: 3 })]} />);
    const row = screen.getByRole('row', { name: /Copilot/ });
    expect(within(row).getByLabelText('Acquisition and Testing (Stage 2) complete')).toBeInTheDocument();
    expect(within(row).getByLabelText('AI Idea complete')).toBeInTheDocument();
    expect(within(row).queryByLabelText(/Scoping complete/)).toBeNull();
  });
});
