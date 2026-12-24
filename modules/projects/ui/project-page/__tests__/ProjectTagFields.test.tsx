import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeObjective } from '@/composition/testing/fixtures/objectives';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject } from '@/modules/projects/model';
import { ProjectTagsCard } from '../ProjectTagsCard';
import { useProjectEditForm } from '../use-project-edit-form';

// useProjectEditForm guards unsaved edits against in-app links, which needs the router.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const LONG = 'Grades approved by Tier 1 battery-pack suppliers';

function Editing({ project, isEditing = true }: { project: PrismProject; isEditing?: boolean }) {
  const { form } = useProjectEditForm(project);
  return <ProjectTagsCard project={project} isEditing={isEditing} form={form} />;
}

describe('ProjectTagsCard', () => {
  beforeEach(() => {
    const result = { id: 'kr-1', title: LONG, unit: '', baseline: null, target: null, current: null, dueDate: null };
    useStore.setState({ objectives: [makeObjective('okr-a', 'Win battery packs', 0, { keyResults: [result] })] });
  });

  it('titles the card as a section in both modes, in the one heading rhythm (B-19)', () => {
    const project = makeProject({ endMarkets: ['packaging'] });
    const { unmount } = render(<Editing project={project} isEditing={false} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Markets & Goals' })).toBeInTheDocument();
    unmount();
    render(<Editing project={project} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Markets & Goals' })).toBeInTheDocument();
  });

  it('shows — for a tag row with nothing set, not "Not set" (B-29)', () => {
    render(<Editing project={makeProject()} isEditing={false} />);
    for (const term of ['End markets', 'Sustainability', 'LCA status', 'OKRs']) {
      expect(screen.getByText(term, { selector: 'dt' }).nextElementSibling).toHaveTextContent(/^—$/);
    }
    expect(screen.queryByText('Not set')).toBeNull();
  });

  it('wraps a long chip label inside the card instead of running past it (B-13)', () => {
    render(<Editing project={makeProject({ okrIds: ['okr-a'], keyResultIds: ['kr-1'], endMarkets: ['packaging'] })} />);

    for (const chip of [
      screen.getByRole('button', { name: LONG }),
      screen.getByRole('button', { name: 'Win battery packs' }),
      screen.getAllByRole('radio')[0]!,
    ]) {
      // The Button base sets whitespace-nowrap and a fixed height.
      expect(chip).toHaveClass('whitespace-normal', 'h-auto', 'max-w-full');
      expect(chip).not.toHaveClass('h-7');
    }
  });
});
