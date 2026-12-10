import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { PipelinePageContent } from '../PipelinePageContent';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const PROJECTS = [
  makeProject({ id: 'a', name: 'Alpha', stage: 'development', innovationType: 'incremental' }),
  makeProject({ id: 'b', name: 'Beta', stage: 'development', innovationType: 'adjacent' }),
  makeProject({ id: 'c', name: 'Gamma', stage: 'scoping', innovationType: 'incremental' }),
];

function rowNames() {
  return within(screen.getByRole('table')).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[0]?.textContent);
}

describe('PipelinePageContent', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [] });
  });

  it('says an empty portfolio is empty and offers one Add Project button (U-12)', async () => {
    render(<PipelinePageContent />);

    expect(screen.getByText('No projects yet')).toBeInTheDocument();
    expect(screen.queryByText('No projects match your filters')).not.toBeInTheDocument();
    const add = screen.getAllByRole('button', { name: 'Add Project' });
    expect(add).toHaveLength(1);
    await userEvent.click(add[0]!);
    expect(screen.getByRole('dialog', { name: 'New Project' })).toBeInTheDocument();
  });

  it('starts filtered to the stage and type a chart link asked for (U-26)', () => {
    useStore.setState({ prismProjects: PROJECTS });
    render(<PipelinePageContent initialStage="development" initialType="incremental" />);

    expect(rowNames()).toEqual([expect.stringContaining('Alpha')]);
  });

  it('offers Clear filters when the filters leave no project (U-12)', async () => {
    useStore.setState({ prismProjects: PROJECTS });
    render(<PipelinePageContent initialStage="launch" />);

    expect(screen.getByText('No projects match your filters')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(rowNames()).toHaveLength(3);
  });
});
