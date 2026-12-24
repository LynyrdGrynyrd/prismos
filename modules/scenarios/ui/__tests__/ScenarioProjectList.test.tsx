import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { ScenarioProjectList } from '../ScenarioProjectList';

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

function listWith(ecv: number) {
  const project = makeProject({ name: 'Pigment', financials: { ...makeProject().financials, ecv } });
  render(<ScenarioProjectList activeProjects={[project]} includedIds={[]} onToggle={vi.fn()} onSetAll={vi.fn()} />);
}

describe('ScenarioProjectList', () => {
  it('writes a negative ECV with the sign before the dollar', () => {
    listWith(-807_000);
    expect(screen.getByText('-$807K ECV')).toBeInTheDocument();
  });

  it('writes ECV in the short format the pipeline uses', () => {
    listWith(8_124_537);
    expect(screen.getByText('$8.1M ECV')).toBeInTheDocument();
  });

  it('says why the optimize panel did not run on an amount not above zero (A-20)', async () => {
    const user = userEvent.setup();
    const onSetAll = vi.fn();
    render(<ScenarioProjectList activeProjects={[makeProject()]} includedIds={[]} onToggle={vi.fn()} onSetAll={onSetAll} />);
    await user.click(screen.getByRole('button', { name: 'Optimize' }));
    const amount = screen.getByLabelText('Resource constraint in dollars');
    await user.type(amount, '-5');
    await user.click(screen.getByRole('button', { name: 'Run' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount above $0.');
    expect(amount).toHaveAttribute('aria-invalid', 'true');
    expect(amount).toHaveAccessibleDescription('Enter an amount above $0.');
    expect(onSetAll).not.toHaveBeenCalled();
  });

  // Owner, 2026-12-15: the amount was a plain number box, with no thousands separators.
  it('groups the digits of the resource constraint', async () => {
    const user = userEvent.setup();
    render(<ScenarioProjectList activeProjects={[makeProject()]} includedIds={[]} onToggle={vi.fn()} onSetAll={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Optimize' }));
    const amount = screen.getByLabelText('Resource constraint in dollars');
    await user.type(amount, '2500000');
    await user.tab();
    expect(amount).toHaveValue('2,500,000');
  });

  it('after an optimize run, hands focus back to Optimize and says what it selected (A-14)', async () => {
    const user = userEvent.setup();
    const onSetAll = vi.fn();
    const projects = [makeProject({ id: 'a', name: 'A' }), makeProject({ id: 'b', name: 'B' })];
    render(<ScenarioProjectList activeProjects={projects} includedIds={[]} onToggle={vi.fn()} onSetAll={onSetAll} />);
    await user.click(screen.getByRole('button', { name: 'Optimize' }));
    // Each project has $1.8M still to spend: $2.5M funds one.
    await user.type(screen.getByLabelText('Resource constraint in dollars'), '2500000');
    await user.click(screen.getByRole('button', { name: 'Run' }));
    expect(onSetAll).toHaveBeenCalledWith(['a']);
    expect(screen.queryByLabelText('Resource constraint in dollars')).toBeNull();
    expect(screen.getByRole('button', { name: 'Optimize' })).toHaveFocus();
    expect(toast.success).toHaveBeenCalledWith('1 of 2 projects selected within $2.5M.');
  });

  it('prints each tick: the checked box keeps its fill on paper (A-18)', () => {
    render(<ScenarioProjectList activeProjects={[makeProject({ id: 'a', name: 'A' })]} includedIds={['a']} onToggle={vi.fn()} onSetAll={vi.fn()} />);
    const box = screen.getByRole('checkbox', { name: /^A/ });
    expect(box).toBeChecked();
    expect(box).toHaveClass('[print-color-adjust:exact]');
  });

  it('lists an AI-adoption project under AI Adoption, not under its hidden innovation type (S-12)', () => {
    const tool = { ...makeProject({ id: 'ai', name: 'Copilot' }), trackType: 'ai-adoption' as const, processVariant: 'rapid' as const };
    render(<ScenarioProjectList activeProjects={[makeProject({ name: 'Pigment' }), tool]} includedIds={[]} onToggle={vi.fn()} onSetAll={vi.fn()} />);
    const heading = screen.getByText('AI Adoption');
    expect(heading.nextElementSibling?.textContent).toContain('Copilot');
    expect(heading.nextElementSibling?.textContent).not.toContain('Pigment');
  });
});
