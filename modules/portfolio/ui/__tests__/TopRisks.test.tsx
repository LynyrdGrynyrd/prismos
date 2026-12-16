import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject, ProjectRisk, RiskLevel } from '@/modules/projects/model';
import { TopRisks } from '../TopRisks';

function risk(id: string, likelihood: RiskLevel, impact: RiskLevel, extra: Partial<ProjectRisk> = {}): ProjectRisk {
  return { id, title: `Risk ${id}`, category: 'technical', likelihood, impact, status: 'open', createdAt: '2026-12-01T00:00:00.000Z', ...extra };
}

function project(id: string, risks: ProjectRisk[], status: PrismProject['status'] = 'active'): PrismProject {
  return { ...makeProject({ gate: 3 }), id, name: `Project ${id}`, status, risks };
}

describe('TopRisks', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-16T12:00:00'));
  });
  afterEach(() => vi.useRealTimers());

  it('lists the five most severe open risks of active projects, each linked to its project', () => {
    const projects = [
      project('a', [risk('a1', 'low', 'low'), risk('a2', 'high', 'high', { owner: 'Plant lead', reviewDate: '2026-12-10' }), risk('a3', 'medium', 'medium')]),
      project('b', [risk('b1', 'medium', 'high'), risk('b2', 'low', 'medium'), risk('b3', 'high', 'low')]),
      project('killed', [risk('k1', 'high', 'high')], 'killed'),
    ];
    render(<TopRisks projects={projects} />);

    const items = within(screen.getByRole('list', { name: 'Top risks' })).getAllByRole('listitem');
    expect(items.map((item) => within(item).getByText(/^Risk /).textContent)).toEqual(['Risk a2', 'Risk b1', 'Risk a3', 'Risk b3', 'Risk b2']);
    expect(items[0]).toHaveTextContent('Project a · Owner Plant lead');
    expect(items[0]).toHaveTextContent('Review due Dec 10, 2026');
    expect(within(items[1]!).getByRole('link', { name: 'Project b' })).toHaveAttribute('href', '/pipeline/b');
    expect(screen.getByText('1 more open risk')).toBeInTheDocument();
  });

  it('says so when no risk is open', () => {
    render(<TopRisks projects={[project('a', [risk('a1', 'high', 'high', { status: 'closed' })])]} />);
    expect(screen.getByText('No open risks.')).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    vi.useRealTimers();
    const { container } = render(<TopRisks projects={[project('a', [risk('a1', 'high', 'high')])]} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
