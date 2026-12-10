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
});
