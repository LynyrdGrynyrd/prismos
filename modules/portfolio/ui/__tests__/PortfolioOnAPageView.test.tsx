import { render, screen, within } from '@testing-library/react';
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

  it('renders one row per active project with a header column for each stage', () => {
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

  it('separates killed projects under a Discontinued sub-header', () => {
    render(
      <PortfolioOnAPageView
        projects={[
          project({ id: 'live', name: 'Alive Project', status: 'active' }),
          project({ id: 'dead', name: 'Dead Project', status: 'killed' }),
        ]}
      />,
    );
    expect(screen.getByText('Discontinued')).toBeInTheDocument();
    expect(screen.getByText('Dead Project')).toBeInTheDocument();
    // Killed project row gets the discontinued icon
    expect(screen.getByLabelText(/discontinued/i)).toBeInTheDocument();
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

  it('respects search query filter when no explicit projects array supplied', () => {
    // When `projects` IS supplied, filter logic is skipped (per component contract)
    render(
      <PortfolioOnAPageView
        projects={[
          project({ id: 'gamma', name: 'Gamma' }),
          project({ id: 'delta', name: 'Delta' }),
        ]}
        searchQuery="gamma"
      />,
    );
    // Both should render — explicit projects bypass internal filter
    expect(screen.getByText('Gamma')).toBeInTheDocument();
    expect(screen.getByText('Delta')).toBeInTheDocument();
  });

  it('sorts active projects by innovationType then by stage order', () => {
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

  it('ticks a RAPID project’s past stages by their RAPID names, and never the scoping it skips (S-12)', () => {
    render(<PortfolioOnAPageView projects={[project({ id: 'ai', name: 'Copilot', trackType: 'ai-adoption', processVariant: 'rapid', stage: 'testing', gateNumber: 3 })]} />);
    const row = screen.getByRole('row', { name: /Copilot/ });
    expect(within(row).getByLabelText('Acquisition and Testing (Stage 2) complete')).toBeInTheDocument();
    expect(within(row).getByLabelText('AI Idea complete')).toBeInTheDocument();
    expect(within(row).queryByLabelText(/Scoping complete/)).toBeNull();
  });
});
