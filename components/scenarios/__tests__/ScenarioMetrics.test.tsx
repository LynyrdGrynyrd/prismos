import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/components/prism/__tests__/fixtures/canvas-fixtures';
import type { PrismProject } from '@/types/prism-project';
import { ScenarioMetrics } from '../ScenarioMetrics';

vi.mock('recharts', async () => {
  const React = await import('react');
  const pass = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children);
  return {
    ResponsiveContainer: pass,
    BarChart: pass,
    Bar: () => null,
    Cell: () => null,
    Tooltip: () => null,
    XAxis: () => null,
    YAxis: () => null,
  };
});

function withEcv(id: string, ecv: number): PrismProject {
  const project = makeProject({ gate: 3 });
  return { ...project, id, financials: { ...project.financials, ecv } };
}

describe('ScenarioMetrics', () => {
  it('writes a negative total ECV with the sign before the dollar and in millions', () => {
    const projects = [withEcv('a', -1_500_000)];
    render(<ScenarioMetrics includedProjectIds={['a']} allProjects={projects} />);

    expect(screen.getByText('-$1.5M')).toBeInTheDocument();
  });
});
