import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { ScenarioDecisions } from '../ScenarioDecisions';

const base = makeProject().financials;
const PROJECTS = [
  makeProject({ id: 'runs', name: 'Runs', stage: 'development', financials: { ...base, ecv: 4_400_000, resourcesRemaining: 1_200_000 } }),
  makeProject({ id: 'waits', name: 'Waits', status: 'on-hold', stage: 'testing', financials: { ...base, ecv: null } }),
  makeProject({ id: 'flagged', name: 'Flagged', status: 'red-flag', stage: 'post-launch' }),
];

const rows = (list: string) =>
  within(screen.getByRole('list', { name: list }))
    .getAllByRole('listitem')
    .map((row) => row.textContent);

describe('ScenarioDecisions', () => {
  it('sorts the projects into fund and hold, each with where it stands now', () => {
    render(<ScenarioDecisions projects={PROJECTS} includedIds={['runs', 'waits']} />);
    expect(screen.getByRole('heading', { name: 'Fund 2' })).toBeInTheDocument();
    expect(rows('Fund')[0]).toMatch(/^WaitsOn Hold now · ECV — · /);
    expect(rows('Fund')[1]).toMatch(/^RunsRuns already · ECV \$4\.4M · \$1\.2M still ahead/);
    expect(rows('Hold')).toHaveLength(1);
    expect(rows('Hold')[0]).toMatch(/^FlaggedRed Flag now/);
  });

  it('links each decision to the gate review that records it, or to the project where no gate is ahead', () => {
    render(<ScenarioDecisions projects={PROJECTS} includedIds={['runs']} />);
    expect(screen.getByRole('link', { name: 'Gate 4 review: Runs' })).toHaveAttribute('href', '/pipeline/runs#gate-reviews');
    expect(screen.getByRole('link', { name: 'Gate 5 review: Waits' })).toHaveAttribute('href', '/pipeline/waits#gate-reviews');
    expect(screen.getByRole('link', { name: 'Open project: Flagged' })).toHaveAttribute('href', '/pipeline/flagged');
  });

  it('shows nothing without an active project, and has no axe violations', async () => {
    const { container, rerender } = render(<ScenarioDecisions projects={PROJECTS} includedIds={['runs']} />);
    expect(await axe(container)).toHaveNoViolations();
    rerender(<ScenarioDecisions projects={[]} includedIds={['gone']} />);
    expect(container).toBeEmptyDOMElement();
  });
});
