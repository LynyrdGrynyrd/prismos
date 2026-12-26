import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject, ProjectRisk, RiskLevel } from '@/modules/projects/model';
import { RISK_BAND_NOTE, RiskHeatMap } from '../RiskHeatMap';

function risk(id: string, likelihood: RiskLevel, impact: RiskLevel, status: ProjectRisk['status'] = 'open'): ProjectRisk {
  return { id, title: `Risk ${id}`, category: 'technical', likelihood, impact, status, createdAt: '2026-12-01T00:00:00.000Z' };
}

function project(id: string, risks: ProjectRisk[], status: PrismProject['status'] = 'active'): PrismProject {
  return { ...makeProject({ gate: 3 }), id, name: id, status, risks };
}

const PROJECTS = [
  project('a', [risk('a1', 'high', 'high'), risk('a2', 'medium', 'high'), risk('a3', 'low', 'low'), risk('a4', 'high', 'high', 'closed')]),
  project('b', [risk('b1', 'high', 'high'), risk('b2', 'medium', 'medium')]),
  project('killed', [risk('k1', 'high', 'high')], 'killed'),
];

describe('RiskHeatMap', () => {
  it('titles the grid by the open risks of open projects in the High band', () => {
    render(<RiskHeatMap projects={PROJECTS} />);
    expect(screen.getByRole('figure', { name: '3 of 5 Open Risks in the High Band' })).toHaveTextContent(RISK_BAND_NOTE);
    expect(screen.getByRole('img', { name: '3 of 5 Open Risks in the High Band' })).toBeInTheDocument();
  });

  it('counts no assumption, however it turned out', () => {
    const assumption = (id: string, held?: boolean) => ({ id, text: id, gate: 3, createdAt: '2026-12-01T00:00:00.000Z', ...(held === undefined ? {} : { result: { held, at: '2026-12-02T00:00:00.000Z' } }) });
    const [first, ...rest] = PROJECTS;
    render(<RiskHeatMap projects={[{ ...first!, assumptions: [assumption('untested'), assumption('held', true), assumption('wrong', false)] }, ...rest]} />);
    expect(screen.getByRole('figure', { name: '3 of 5 Open Risks in the High Band' })).toBeInTheDocument();
  });

  it('counts each cell in the table, zeros included', async () => {
    const user = userEvent.setup();
    render(<RiskHeatMap projects={PROJECTS} />);

    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table'))
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent).join(' '));
    expect(rows).toEqual([
      'High Low Medium 0',
      'High Medium High 0',
      'High High High 2',
      'Medium Low Low 0',
      'Medium Medium Medium 1',
      'Medium High High 1',
      'Low Low Low 1',
      'Low Medium Low 0',
      'Low High Medium 0',
    ]);
  });

  it('draws a bubble only where there are risks, its area by the count', () => {
    const { container } = render(<RiskHeatMap projects={PROJECTS} />);
    const bubbles = Array.from(container.querySelectorAll<HTMLElement>('span.rounded-full'));
    // 36% of the cell's width for the cell of 2; 36 × √(1/2) ≈ 25% for each cell of 1.
    expect(bubbles.map((b) => b.style.width.endsWith('%') && Math.round(Number.parseFloat(b.style.width)))).toEqual([36, 25, 25, 25]);
    // Row by row from the top: High × High, Medium × Medium, Medium × High, Low × Low. The High band is the emphasis.
    expect(bubbles.map((b) => b.style.background)).toEqual(['var(--viz-emphasis)', 'var(--viz-context)', 'var(--viz-emphasis)', 'var(--viz-context)']);
  });

  it('keeps its frame and says so when no risk is open', () => {
    render(<RiskHeatMap projects={[project('a', [risk('a1', 'high', 'high', 'closed')])]} />);
    expect(screen.getByRole('figure', { name: 'No Open Risks' })).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Table' })).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<RiskHeatMap projects={PROJECTS} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
