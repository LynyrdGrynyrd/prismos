import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { ScenarioProjectList } from '../ScenarioProjectList';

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
