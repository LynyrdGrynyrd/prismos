import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { AddPrismProjectModal } from '../AddPrismProjectModal';

const REQUIRED = ['Project Name', 'Project Lead', 'Description', 'Sponsor'];

describe('AddPrismProjectModal', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [], prismPortfolio: null });
  });

  it('marks every required field, and the mark is not read aloud', async () => {
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} />);

    for (const label of REQUIRED) {
      // The accessible name leaves out the aria-hidden mark; `required` is what a screen reader announces.
      const input = screen.getByRole('textbox', { name: label });
      expect(input).toBeRequired();
      expect(screen.getByText(label, { selector: 'label' }).textContent).toBe(`${label} *`);
    }
    expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations();
  });

  it('reports every missing field at once and adds nothing', async () => {
    const onOpenChange = vi.fn();
    render(<AddPrismProjectModal open onOpenChange={onOpenChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Add Project' }));

    for (const message of ['Name is required', 'Lead is required', 'Description is required', 'Sponsor is required']) {
      expect(await screen.findByText(message)).toBeInTheDocument();
    }
    expect(useStore.getState().prismProjects).toHaveLength(0);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('treats spaces as empty', async () => {
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Project Name' }), '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Add Project' }));

    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(useStore.getState().prismProjects).toHaveLength(0);
  });

  it('adds the project once the required fields are filled', async () => {
    const onOpenChange = vi.fn();
    render(<AddPrismProjectModal open onOpenChange={onOpenChange} />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Project Name' }), '  Test Project ');
    await userEvent.type(screen.getByRole('textbox', { name: 'Project Lead' }), 'Lead');
    await userEvent.type(screen.getByRole('textbox', { name: 'Description' }), 'Summary');
    await userEvent.type(screen.getByRole('textbox', { name: 'Sponsor' }), 'Sponsor');
    await userEvent.click(screen.getByRole('button', { name: 'Add Project' }));

    expect(useStore.getState().prismProjects.map((p) => p.name)).toEqual(['Test Project']);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
