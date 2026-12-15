import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { FinancialModelingView } from '../FinancialModelingView';

describe('FinancialModelingView', () => {
  beforeEach(() => useStore.setState({ prismProjects: [] }));

  it('shows the inputs read-only to a role that may not change the project (D-02)', () => {
    useStore.setState({ prismProjects: [makeProject()], viewerRole: 'evaluator' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<FinancialModelingView projectId="proj-1" />);
    expect(screen.getByLabelText('Development Cost (D, $)')).toBeDisabled();
    expect(screen.getByRole('button', { name: /Add Row/ })).toBeDisabled();
  });

  it('names a missing project in a level-1 heading, with a way back (U-13)', async () => {
    const { container } = render(<FinancialModelingView projectId="proj-missing" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Project not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Pipeline' })).toHaveAttribute('href', '/pipeline');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows no ECV figure for an AI-adoption project, and says why (S-12)', async () => {
    const base = makeProject();
    const { productivityIndex: _pi, ...financials } = base.financials;
    useStore.setState({
      prismProjects: [{ ...base, trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2, financials: { ...financials, ecv: null } }],
    });
    const { container } = render(<FinancialModelingView projectId="proj-1" />);

    expect(screen.getByText('Not computed for AI-adoption projects')).toBeInTheDocument();
    expect(screen.queryByText(/Gate-Specific ECV/)).toBeNull();
    expect(screen.queryByText('Productivity Index (PI)')).toBeNull();
    expect(await axe(container)).toHaveNoViolations();

    await userEvent.click(screen.getByRole('tab', { name: 'Fuzzy Pay-Off' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Not computed for AI-adoption projects');
  });
});
