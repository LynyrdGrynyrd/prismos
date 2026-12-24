import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { PrismScoringView } from '../PrismScoringView';

describe('PrismScoringView', () => {
  beforeEach(() => useStore.setState({ prismProjects: [] }));

  it('names a missing project in a level-1 heading, with a way back (U-13)', async () => {
    const { container } = render(<PrismScoringView projectId="proj-missing" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Project not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Pipeline' })).toHaveAttribute('href', '/pipeline');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('scores an AI-adoption project with SPARK: no PRISM score, Ps, AI rater or prompt, and no PRISM evaluation made (S-11)', async () => {
    const tool = makeProject({ id: 'ai', name: 'Formulation Copilot', trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2 });
    useStore.setState({ prismProjects: [tool], scorecards: [] });
    const { container } = render(<PrismScoringView projectId="ai" />);

    expect(screen.getByRole('heading', { level: 2, name: 'SPARK Scorecard' })).toBeInTheDocument();
    expect(screen.queryByText(/PRISM score/i)).toBeNull();
    expect(screen.queryByText(/\bPs\b/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Add AI Rater|Generate AI Prompt/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Value-Based Scorecard' })).toBeNull();
    expect(useStore.getState().prismProjects[0]!.prismEvaluations).toEqual([]);
    expect(await axe(container)).toHaveNoViolations();
  });

  // D-01: the page made an evaluation on load; now the first score, AI rater or group session does.
  it('makes no evaluation until one is needed, and the Group tab and Add AI Rater still open on an unscored project', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })] });
    render(<PrismScoringView projectId="p1" />);
    await screen.findByRole('tab', { name: 'Group' });
    expect(useStore.getState().prismProjects[0]!.prismEvaluations).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Add AI Rater' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(useStore.getState().prismProjects[0]!.prismEvaluations).toHaveLength(1);
  });

  it('opens the Group tab on an unscored project', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })] });
    render(<PrismScoringView projectId="p1" />);

    await user.click(await screen.findByRole('tab', { name: 'Group' }));
    expect(screen.queryByText('Loading evaluation...')).toBeNull();
  });

  it('shows one Add AI Rater button on the Group tab: the panel owns it there', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })] });
    render(<PrismScoringView projectId="p1" />);

    await user.click(await screen.findByRole('tab', { name: 'Group' }));
    await screen.findByRole('heading', { name: 'Consensus Quality' });
    expect(screen.getAllByRole('button', { name: 'Add AI Rater' })).toHaveLength(1);
  });

  it('lets a viewer read the scores but not change them (D-02)', async () => {
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })], viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<PrismScoringView projectId="p1" />);
    const score = (await screen.findAllByRole('button', { name: 'Score 7 of 10' }))[0]!;
    expect(score).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Add AI Rater' })).toBeNull();
  });

  it('makes one evaluation when the Group tab opens, though Radix asks twice', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })] });
    render(<PrismScoringView projectId="p1" />);
    await user.click(await screen.findByRole('tab', { name: 'Group' }));
    await waitFor(() => expect(useStore.getState().prismProjects[0]!.prismEvaluations).toHaveLength(1));
  });

  it('makes no evaluation when a viewer opens the Group tab (D-02)', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })], viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<PrismScoringView projectId="p1" />);
    await user.click(await screen.findByRole('tab', { name: 'Group' }));
    expect(useStore.getState().prismProjects[0]!.prismEvaluations).toEqual([]);
    expect(screen.getByText('No scores yet.')).toBeInTheDocument();
  });

  it('keeps a viewer’s copied prompt and research out of the evaluation (D-02)', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })] });
    render(<PrismScoringView projectId="p1" />);
    await user.click(await screen.findByRole('tab', { name: 'Group' }));
    await waitFor(() => expect(useStore.getState().prismProjects[0]!.prismEvaluations).toHaveLength(1));

    useStore.setState({ viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    await user.click(screen.getByRole('button', { name: 'Generate AI Prompt' }));
    const stage1 = await screen.findByRole('tab', { name: 'Stage 1 research' });
    expect(stage1).toBeDisabled();
  });

  // The server takes an evaluator's own entry and nothing else, so nothing here may try to save more.
  it('lets an evaluator score and add AI runs, but not keep prompts or research, or take a run off', async () => {
    const user = userEvent.setup();
    const run = { id: 'ai-1', name: 'Claude run 1', type: 'ai-generated' as const, model: 'Claude' };
    const now = '2026-12-01T00:00:00.000Z';
    const evaluation = {
      id: 'e1', projectId: 'p1', name: 'Initial Evaluation', mode: 'individual' as const, raters: [run], raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: 0, totalScore: null, ps: null, psModel: 'lookup' as const }, createdAt: now, updatedAt: now,
    };
    useStore.setState({ prismProjects: [makeProject({ id: 'p1', prismEvaluations: [evaluation] })], viewerRole: 'evaluator', viewer: { id: 'eve', name: 'Eve' } });
    onTestFinished(() => useStore.setState({ viewerRole: null, viewer: null }));
    render(<PrismScoringView projectId="p1" />);

    expect((await screen.findAllByRole('button', { name: 'Score 7 of 10' }))[0]).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Generate AI Prompt' }));
    expect(await screen.findByRole('tab', { name: 'Stage 1 research' })).toBeDisabled();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('tab', { name: 'Group' }));
    expect(await screen.findByRole('button', { name: 'Add AI Rater' })).toBeEnabled();
    expect(screen.getAllByText('Claude run 1').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
  });

  it('shows no Group Mode callout of helper text on the Group tab (B-28)', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })] });
    render(<PrismScoringView projectId="p1" />);

    await user.click(await screen.findByRole('tab', { name: 'Group' }));
    expect(screen.queryByText(/enables multi-rater PRISM evaluation/)).toBeNull();
  });

  it.each(['Generate AI Prompt', 'Add AI Rater'])('returns focus to %s when its dialog closes (B-10)', async (name) => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })] });
    render(<PrismScoringView projectId="p1" />);
    const opener = await screen.findByRole('button', { name });

    opener.focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name })).toHaveFocus());
  });
});

// UX review 2026-12-15: a tap saved a score at once, with no way to take it back.
describe('PrismScoringView — Undo last score', () => {
  it('takes back the last score tapped, and is off until there is one', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: [makeProject({ id: 'p1', prismEvaluations: [] })], viewerRole: null });
    render(<PrismScoringView projectId="p1" />);

    const undo = screen.getByRole('button', { name: 'Undo last score' });
    expect(undo).toBeDisabled();
    const score = (await screen.findAllByRole('button', { name: 'Score 7 of 10' }))[0]!;
    await user.click(score);
    expect(score).toHaveAttribute('aria-pressed', 'true');

    await user.click(undo);
    expect(score).toHaveAttribute('aria-pressed', 'false');
    expect(undo).toBeDisabled();
  });

  it('is not offered to a viewer, who cannot score (D-02)', () => {
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })], viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<PrismScoringView projectId="p1" />);
    expect(screen.queryByRole('button', { name: 'Undo last score' })).not.toBeInTheDocument();
  });
});
