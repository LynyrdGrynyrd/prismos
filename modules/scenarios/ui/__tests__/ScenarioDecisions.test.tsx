import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { ScenarioDecisions } from '../ScenarioDecisions';

const base = makeProject().financials;
const PROJECTS = [
  makeProject({ id: 'runs', name: 'Runs', stage: 'development', financials: { ...base, ecv: 4_400_000, resourcesRemaining: 1_200_000 } }),
  makeProject({ id: 'waits', name: 'Waits', status: 'on-hold', stage: 'testing', financials: { ...base, resourcesRemaining: 500_000 } }),
  // XPress holds no gate that closes Development.
  makeProject({ id: 'flagged', name: 'Flagged', status: 'red-flag', processVariant: 'xpress' }),
  makeProject({ id: 'early', name: 'Early', stage: 'discovery', gateNumber: 1, financials: { ...base, ecv: null, resourcesRemaining: 90_000 } }),
];

const rows = (list: string) =>
  within(screen.getByRole('list', { name: list }))
    .getAllByRole('listitem')
    .map((row) => row.textContent);

describe('ScenarioDecisions', () => {
  it('sorts the projects into fund and hold, each with where it stands now', () => {
    render(<ScenarioDecisions projects={PROJECTS} includedIds={['runs', 'waits']} />);
    expect(screen.getByRole('heading', { name: 'Fund 2' })).toBeInTheDocument();
    expect(rows('Fund')[0]).toMatch(/^WaitsOn Hold now · ECV \$1\.1M · \$500K still ahead/);
    expect(rows('Fund')[1]).toMatch(/^RunsRuns already · ECV \$4\.4M · \$1\.2M still ahead/);
    expect(rows('Hold')).toHaveLength(1);
    expect(rows('Hold')[0]).toMatch(/^FlaggedRed Flag now/);
  });

  it('lists a project nobody can value yet apart from the ones to hold, with the reason and its gate link', () => {
    render(<ScenarioDecisions projects={PROJECTS} includedIds={['runs']} />);
    expect(screen.getByRole('heading', { name: 'Not valued yet 1' })).toBeInTheDocument();
    expect(rows('Not valued yet')[0]).toMatch(/^EarlyActive now · Too early at Gate 1 · \$90K still ahead/);
    expect(rows('Hold').join()).not.toContain('Early');
    expect(screen.getByRole('link', { name: 'Gate 1 review: Early' })).toHaveAttribute('href', '/pipeline/early');
  });

  it('has no third group when every project is valued', () => {
    render(<ScenarioDecisions projects={PROJECTS.slice(0, 3)} includedIds={['runs']} />);
    expect(screen.queryByRole('heading', { name: /^Not valued yet/ })).toBeNull();
  });

  it('links each decision to the gate review that records it, or to the project where no gate is ahead', () => {
    render(<ScenarioDecisions projects={PROJECTS} includedIds={['runs']} />);
    expect(screen.getByRole('link', { name: 'Gate 4 review: Runs' })).toHaveAttribute('href', '/pipeline/runs');
    expect(screen.getByRole('link', { name: 'Gate 5 review: Waits' })).toHaveAttribute('href', '/pipeline/waits');
    expect(screen.getByRole('link', { name: 'Open project: Flagged' })).toHaveAttribute('href', '/pipeline/flagged');
  });

  it('shows nothing without an active project, and has no axe violations', async () => {
    const { container, rerender } = render(<ScenarioDecisions projects={PROJECTS} includedIds={['runs']} />);
    expect(await axe(container)).toHaveNoViolations();
    rerender(<ScenarioDecisions projects={[]} includedIds={['gone']} />);
    expect(container).toBeEmptyDOMElement();
  });
});
