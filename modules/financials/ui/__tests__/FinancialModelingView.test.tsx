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

  it('shows the inputs read-only to a role that may not change the project', () => {
    useStore.setState({ prismProjects: [makeProject()], viewerRole: 'evaluator' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<FinancialModelingView projectId="proj-1" />);
    for (const label of ['Development estimate (D, $)', 'Development plan ($)', 'Development spent ($)', 'Cash flow in year 1', 'Discount rate (risk-free, %)', 'Pc (commercial success, not Ps, %)']) {
      expect(screen.getByLabelText(label)).toBeDisabled();
    }
    for (const button of ['Add year 6', 'Remove year 1', 'Estimate Pc']) expect(screen.getByRole('button', { name: button })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Person-days' })).toBeDisabled();
  });

  it('puts the result before every input', () => {
    useStore.setState({ prismProjects: [makeProject()] });
    render(<FinancialModelingView projectId="proj-1" />);
    const result = screen.getByText('$1.1M on average. 30% chance of a gain.');
    expect(result.compareDocumentPosition(screen.getAllByRole('textbox')[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(result.compareDocumentPosition(screen.getByRole('tablist')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  // Robo-Picker from nothing: PV $8M at 0%, half of D spent, so ECV $1,412,500 over $1.5M still ahead.
  it('values a project as its money is entered', async () => {
    const user = userEvent.setup();
    const base = makeProject();
    useStore.setState({
      prismProjects: [
        {
          ...base,
          financials: { ...base.financials, devCost: 0, validationCost: 0, commercializationCost: 0, feasibilityCost: 0, cashFlows: [], pv: 0, ecv: null, resourcesRemaining: 0 },
        },
      ],
    });
    render(<FinancialModelingView projectId="proj-1" />);
    expect(screen.getByText('Needs a cash flow')).toBeInTheDocument();
    expect(screen.queryByText('What Can Happen')).toBeNull();

    await user.type(screen.getByLabelText('Development estimate (D, $)'), '600000');
    await user.type(screen.getByLabelText('Development spent ($)'), '300000');
    await user.type(screen.getByLabelText('Testing estimate (V, $)'), '700000');
    await user.type(screen.getByLabelText('Launch estimate (C, $)'), '500000');
    await user.click(screen.getByLabelText('Cash flow in year 1'));
    await user.paste('4,000,000\n4,000,000');
    const rate = screen.getByLabelText('Discount rate (risk-free, %)');
    await user.clear(rate);
    await user.type(rate, '0');
    await user.tab();

    expect(screen.getByTestId('pv-display')).toHaveTextContent('$8,000,000');
    expect(screen.getByText('$1.4M on average. 30% chance of a gain.')).toBeInTheDocument();
    expect(screen.getByText('$1,412,500')).toBeInTheDocument();
    expect(screen.getByText('ECV ÷ $1,500,000 still ahead')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '70% Chance of a Loss, Up to $1.5M' })).toBeInTheDocument();
    // A $0 someone types reaches the store as an answer.
    await user.clear(screen.getByLabelText('Testing estimate (V, $)'));
    await user.tab();
    expect(screen.getByText('Testing cost not entered, so the ECV counts $0.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Testing estimate (V, $)'), '0');
    await user.tab();
    expect(screen.queryByText(/not entered/)).toBeNull();
    expect(useStore.getState().prismProjects[0]!.financials).toMatchObject({
      zeroCosts: ['validationCost'],
      actualCostByStage: { development: 300_000 },
      cashFlows: [{ year: 1, amount: 4_000_000 }, { year: 2, amount: 4_000_000 }],
      discountRate: 0,
    });
  });

  it('has no axe violations', async () => {
    useStore.setState({ prismProjects: [makeProject()] });
    const { container } = render(<FinancialModelingView projectId="proj-1" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('names a missing project in a level-1 heading, with a way back', async () => {
    const { container } = render(<FinancialModelingView projectId="proj-missing" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Project not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Pipeline' })).toHaveAttribute('href', '/pipeline');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows no ECV figure for an AI-adoption project, and says why', async () => {
    const base = makeProject();
    const { productivityIndex: _pi, ...financials } = base.financials;
    useStore.setState({
      prismProjects: [{ ...base, trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2, financials: { ...financials, ecv: null } }],
    });
    const { container } = render(<FinancialModelingView projectId="proj-1" />);

    expect(screen.getByText('Not computed for AI-adoption projects')).toBeInTheDocument();
    expect(screen.queryByText('Productivity index (PI)')).toBeNull();
    for (const title of ['What Can Happen', 'What It Rests On']) expect(screen.queryByRole('heading', { name: title })).toBeNull();
    expect(await axe(container)).toHaveNoViolations();

    for (const name of ['Fuzzy Pay-Off', 'Monte Carlo']) {
      await userEvent.click(screen.getByRole('tab', { name }));
      expect(screen.getByRole('tabpanel')).toHaveTextContent('Not computed for AI-adoption projects');
    }
  });
});
