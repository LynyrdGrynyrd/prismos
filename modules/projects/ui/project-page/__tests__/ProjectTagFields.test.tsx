import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeObjective } from '@/composition/testing/fixtures/objectives';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject } from '@/modules/projects/model';
import { ProjectTagFields } from '../ProjectTagFields';
import { useProjectEditForm } from '../use-project-edit-form';

// useProjectEditForm guards unsaved edits against in-app links, which needs the router.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));

const LONG = 'Grades approved by Tier 1 battery-pack suppliers';

function Editing({ project }: { project: PrismProject }) {
  const { form } = useProjectEditForm(project, true);
  return <ProjectTagFields product form={form} />;
}

describe('ProjectTagFields', () => {
  beforeEach(() => {
    const result = { id: 'kr-1', title: LONG, unit: '', baseline: null, target: null, current: null, dueDate: null };
    useStore.setState({ objectives: [makeObjective('okr-a', 'Win battery packs', 0, { keyResults: [result] })] });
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
