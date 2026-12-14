import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject } from '@/modules/projects/model';
import { ProjectSummaryCards } from '../ProjectSummaryCards';
import { useProjectEditForm } from '../use-project-edit-form';

// useProjectEditForm guards unsaved edits against in-app links, which needs the router.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

function Reading({ project }: { project: PrismProject }) {
  const { form } = useProjectEditForm(project);
  return <ProjectSummaryCards project={project} isEditing={false} form={form} />;
}

describe('ProjectSummaryCards stage card', () => {
  it('names only the next gate before the first one, not "Gate 1 · Next: Gate 1" (B-24)', () => {
    render(<Reading project={makeProject({ stage: 'discovery', gateNumber: 1, processVariant: 'lite' })} />);
    expect(screen.getByText(/process$/)).toHaveTextContent(/^Next: Gate 1 · Lite process$/);
  });

  it('names the gate passed and the next one past the first gate', () => {
    render(<Reading project={makeProject({ stage: 'development', gateNumber: 3 })} />);
    expect(screen.getByText(/process$/)).toHaveTextContent(/^Gate 3 · Next: Gate 4 · Full process$/);
  });
});
