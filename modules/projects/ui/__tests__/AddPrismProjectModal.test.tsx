import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { toast } from 'sonner';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { AddPrismProjectModal } from '../AddPrismProjectModal';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const TRIGGER = <button type="button">New project</button>;

/** The pipeline's use: the dialog's own trigger opens it. */
function Opener() {
  const [open, setOpen] = useState(false);
  return <AddPrismProjectModal open={open} onOpenChange={setOpen} trigger={TRIGGER} />;
}

const REQUIRED = ['Project Name', 'Project Lead', 'Description', 'Sponsor'];

describe('AddPrismProjectModal', () => {
  // Radix Select calls these, and jsdom lacks them.
  beforeAll(() => {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    Element.prototype.scrollIntoView = () => undefined;
  });

  beforeEach(() => {
    useStore.setState({ prismProjects: [], prismPortfolio: null });
  });

  it('marks every required field, and the mark is not read aloud', async () => {
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);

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
    render(<AddPrismProjectModal open onOpenChange={onOpenChange} trigger={TRIGGER} />);

    await userEvent.click(screen.getByRole('button', { name: 'Add Project' }));

    for (const message of ['Name is required', 'Lead is required', 'Description is required', 'Sponsor is required']) {
      expect(await screen.findByText(message)).toBeInTheDocument();
    }
    expect(useStore.getState().prismProjects).toHaveLength(0);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('treats spaces as empty', async () => {
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Project Name' }), '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Add Project' }));

    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(useStore.getState().prismProjects).toHaveLength(0);
  });

  it('adds the project once the required fields are filled', async () => {
    const onOpenChange = vi.fn();
    render(<AddPrismProjectModal open onOpenChange={onOpenChange} trigger={TRIGGER} />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Project Name' }), '  Test Project ');
    await userEvent.type(screen.getByRole('textbox', { name: 'Project Lead' }), 'Lead');
    await userEvent.type(screen.getByRole('textbox', { name: 'Description' }), 'Summary');
    await userEvent.type(screen.getByRole('textbox', { name: 'Sponsor' }), 'Sponsor');
    await userEvent.click(screen.getByRole('button', { name: 'Add Project' }));

    expect(useStore.getState().prismProjects.map((p) => p.name)).toEqual(['Test Project']);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('says the project was added and opens it (U-03)', async () => {
    push.mockClear();
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);

    for (const [label, value] of [['Project Name', 'Opened'], ['Project Lead', 'Lead'], ['Description', 'Summary'], ['Sponsor', 'Sponsor']] as const) {
      await userEvent.type(screen.getByRole('textbox', { name: label }), value);
    }
    await userEvent.click(screen.getByRole('button', { name: 'Add Project' }));

    const [project] = useStore.getState().prismProjects;
    expect(toast.success).toHaveBeenCalledWith('Project added');
    expect(push).toHaveBeenCalledWith(`/pipeline/${project?.id}`);
  });

  it('gives focus back to its trigger on Escape (U-03)', async () => {
    const user = userEvent.setup();
    render(<Opener />);
    const trigger = screen.getByRole('button', { name: 'New project' });

    await user.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('asks for no gate and stores the one that opens the stage in its variant (SM-13)', async () => {
    const user = userEvent.setup();
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);
    expect(screen.queryByRole('spinbutton', { name: /gate/i })).toBeNull();

    await user.click(screen.getByRole('combobox', { name: 'Process Variant' }));
    await user.click(screen.getByRole('option', { name: 'Lite' }));
    await user.click(screen.getByRole('combobox', { name: 'Stage' }));
    await user.click(screen.getByRole('option', { name: 'Development' }));
    for (const [label, value] of [['Project Name', 'Lite'], ['Project Lead', 'Lead'], ['Description', 'Summary'], ['Sponsor', 'Sponsor']] as const) {
      await user.type(screen.getByRole('textbox', { name: label }), value);
    }
    await user.click(screen.getByRole('button', { name: 'Add Project' }));

    expect(useStore.getState().prismProjects[0]).toMatchObject({ processVariant: 'lite', stage: 'development', gateNumber: 3 });
    expect(await axe(document.body)).toHaveNoViolations();
  });
});
