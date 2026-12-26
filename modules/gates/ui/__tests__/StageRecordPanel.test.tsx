import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { gateSnapshot } from '@/modules/gates/model/decision-outcome';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { PrismProject } from '@/modules/projects/model';
import { StageRecordPanel } from '../StageRecordPanel';

/** The Go that opened Development for a project, with an estimate of 80% for it (Pd) on record. */
function goInto(projectId: string, entered = true): GateReviewRecord {
  const createdAt = '2025-06-10T12:00:00.000Z';
  const snapshot = gateSnapshot(makeProject({ financials: { ...makeProject().financials, probabilityDevelopmentSuccess: 0.8 } }), createdAt);
  return {
    id: `go-${projectId}`, projectId, gateNumber: 3, reviewDate: '2025-06-10', attendees: [], deliverables: [], decision: 'go', rationale: 'Go.',
    mustMeet: [], shouldMeet: [], createdAt, updatedAt: createdAt, ...(entered ? { snapshot } : {}),
  };
}

const KILLED = { stage: 'development', status: 'killed', killedAt: '2025-12-01T12:00:00.000Z' } as const;
/** Lite holds no gate between Development and Testing, so the move alone takes a project through. */
const THROUGH = { stage: 'testing', processVariant: 'lite', stageChangedAt: '2025-12-01T12:00:00.000Z' } as const;

/** A portfolio with this many projects killed in Development, through it, and in it. */
function show({ killed = 0, through = 0, open = 0 }: { killed?: number; through?: number; open?: number }, notEntered = 0) {
  const some = (n: number, kind: string, fields: Partial<PrismProject>) => Array.from({ length: n }, (_, i) => makeProject({ id: `${kind}-${i}`, ...fields }));
  const projects = [...some(killed, 'killed', KILLED), ...some(through, 'through', THROUGH), ...some(open, 'open', {}), ...some(notEntered, 'not-entered', {})];
  useStore.setState({ prismProjects: projects, gateReviews: projects.map(({ id }) => goInto(id, !id.startsWith('not-entered'))) });
  return render(<StageRecordPanel />);
}

/** The cells of a stage's row: the stage, what happened, and the two ranges. */
const cells = (stage: RegExp) => within(screen.getByRole('row', { name: stage })).getAllByRole('cell').map((cell) => cell.textContent);
const heading = () => screen.getByRole('heading', { level: 3 }).textContent;

describe('StageRecordPanel', () => {
  beforeEach(() => {
    useStore.setState({ isHydrated: true, isGateReviewsHydrated: true, isPostLaunchReviewsHydrated: true, prismProjects: [], gateReviews: [], postLaunchReviews: [] });
  });

  it('shows nothing until a project has finished a stage', () => {
    const { container } = show({ open: 6 });
    expect(container).toBeEmptyDOMElement();
  });

  it.each(['isHydrated', 'isGateReviewsHydrated', 'isPostLaunchReviewsHydrated'] as const)('shows nothing before %s', (loaded) => {
    // Already asked for, so the panel starts no load of its own here.
    useStore.setState({ loadGateReviews: () => Promise.resolve(), loadPostLaunchReviews: () => Promise.resolve(), [loaded]: false });
    const { container } = show({ killed: 5 });
    expect(container).toBeEmptyDOMElement();
  });

  it('gives counts and a dash at 4 answers, and the two ranges from 5', () => {
    const { unmount } = show({ killed: 3, through: 1, open: 2 });
    expect(cells(/^Development \(Pd\)/)).toEqual(['6 went in: 1 got through, 3 stopped, 2 still in it', '—', '—']);
    expect(heading()).toBe('Too few projects with an estimate have finished a stage to compare');
    unmount();

    show({ killed: 3, through: 2, open: 2 });
    expect(cells(/^Development \(Pd\)/)).toEqual(['7 went in: 2 got through, 3 stopped, 2 still in it', '2 to 4 of 7', '3 to 7 of 7']);
    expect(heading()).toBe('No stage is outside what the estimates allow');
  });

  it('compares nothing while no estimate is on record, however many have finished, and says how many have none', () => {
    const projects = Array.from({ length: 6 }, (_, i) => makeProject({ id: `p${i}`, ...KILLED }));
    useStore.setState({ prismProjects: projects, gateReviews: projects.map(({ id }) => goInto(id, false)) });
    render(<StageRecordPanel />);
    expect(cells(/^Development \(Pd\)/)).toEqual(['6 went in: 6 stopped', '—', '—']);
    expect(heading()).toBe('Too few projects with an estimate have finished a stage to compare');
    expect(screen.getByText(/ 6 projects went into a stage with no estimate on record, counted there but not compared\.$/)).toBeInTheDocument();
  });

  it('names a stage where fewer projects get through than the estimates allow', () => {
    show({ killed: 5, open: 1 }, 1);
    expect(heading()).toBe('Fewer projects get through Development than estimated: at most 1 of 6, and the estimates allow 3 to 6');
    expect(cells(/^Development \(Pd\)/)).toEqual(['7 went in: 5 stopped, 2 still in it', '0 to 1 of 6', '3 to 6 of 6']);
    expect(screen.getByText(/ 1 project went into a stage with no estimate on record, counted there but not compared\.$/)).toBeInTheDocument();
  });

  it('names a stage where more get through, and says how many other stages are outside', () => {
    // All 20 get through Development and stop in Testing, both at 80%.
    const projects = Array.from({ length: 20 }, (_, i) => makeProject({ id: `p${i}`, ...THROUGH, status: 'killed', killedAt: '2026-03-01T12:00:00.000Z' }));
    useStore.setState({ prismProjects: projects, gateReviews: projects.map(({ id }) => goInto(id)) });
    render(<StageRecordPanel />);
    expect(heading()).toBe('More projects get through Development than estimated: at least 20 of 20, and the estimates allow 12 to 19. 1 more stage is outside');
    expect(cells(/^Development \(Pd\)/)).toEqual(['20 went in: 20 got through', '20 of 20', '12 to 19 of 20']);
  });

  it('shows no percent and no status color or icon, in a table the keyboard can scroll', async () => {
    const { container } = show({ killed: 5, open: 1 }, 1);
    expect(container).not.toHaveTextContent('%');
    expect(container.querySelector('svg, [class*="destructive"], [class*="success"], [class*="warning"]')).toBeNull();
    const region = screen.getByRole('region', { name: 'Estimates and outcomes table' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toContainElement(screen.getByRole('table'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows the first sample portfolio three stages, with too few answers to compare', () => {
    const { projects, gateReviews } = DEMO_SETS.find(({ id }) => id === 'materials')!;
    useStore.setState({ prismProjects: projects, gateReviews });
    render(<StageRecordPanel />);
    expect(screen.getAllByRole('rowheader')).toHaveLength(3);
    expect(cells(/^Business Case \(Pf\)/)).toEqual(['2 went in: 1 got through, 1 still in it', '—', '—']);
    expect(cells(/^Development \(Pd\)/)).toEqual(['4 went in: 2 got through, 2 still in it', '—', '—']);
    expect(cells(/^Testing \(Pv\)/)).toEqual(['2 went in: 1 got through, 1 still in it', '—', '—']);
  });
});
