import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { beforeEach, describe, expect, it } from 'vitest';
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
});
