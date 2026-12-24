import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { toast } from 'sonner';
import { beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { PROJECT_NAME_MAX } from '@/modules/projects/model';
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

  it('takes no more than PROJECT_NAME_MAX characters of name (B-32)', () => {
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);

    expect(screen.getByRole('textbox', { name: 'Project Name' })).toHaveAttribute('maxLength', String(PROJECT_NAME_MAX));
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

  // Owner, 2026-12-15: the Settings discount rate was ignored; every new project got 5%.
  it("gives the new project the portfolio's default discount rate", async () => {
    const settings = useStore.getState().portfolioSettings;
    useStore.setState({ portfolioSettings: { ...settings, defaultDiscountRate: 0.08 } });
    onTestFinished(() => useStore.setState({ portfolioSettings: settings }));
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);

    for (const [label, value] of [['Project Name', 'Rated'], ['Project Lead', 'Lead'], ['Description', 'Summary'], ['Sponsor', 'Sponsor']] as const) {
      await userEvent.type(screen.getByRole('textbox', { name: label }), value);
    }
    await userEvent.click(screen.getByRole('button', { name: 'Add Project' }));

    expect(useStore.getState().prismProjects[0]?.financials.discountRate).toBe(0.08);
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

  it('locks an AI-adoption project to RAPID, offers RAPID stages and hides product fields (S-12)', async () => {
    const user = userEvent.setup();
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);

    // Start on a stage RAPID does not have, so switching the track has to move it.
    await user.click(screen.getByRole('combobox', { name: 'Stage' }));
    await user.click(screen.getByRole('option', { name: 'Scoping' }));
    await user.click(screen.getByRole('combobox', { name: 'Track Type' }));
    await user.click(screen.getByRole('option', { name: 'AI Adoption' }));

    expect(screen.getByRole('combobox', { name: 'Process Variant' })).toHaveTextContent('RAPID');
    expect(screen.getByRole('combobox', { name: 'Process Variant' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Stage' })).toHaveTextContent('AI Idea');
    expect(screen.queryByRole('combobox', { name: 'Innovation Type' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: /TRL/ })).toBeNull();

    await user.click(screen.getByRole('combobox', { name: 'Stage' }));
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'AI Idea',
      'Due Diligence and Business Case (Stage 1)',
      'Acquisition and Testing (Stage 2)',
      'Pilot (Stage 3)',
      'Scale to Production (Stage 4)',
      'Ongoing Production',
    ]);
    await user.click(screen.getByRole('option', { name: 'Acquisition and Testing (Stage 2)' }));
    for (const [label, value] of [['Project Name', 'Copilot'], ['Project Lead', 'Lead'], ['Description', 'Summary'], ['Sponsor', 'Sponsor']] as const) {
      await user.type(screen.getByRole('textbox', { name: label }), value);
    }
    await user.click(screen.getByRole('button', { name: 'Add Project' }));

    const [project] = useStore.getState().prismProjects;
    expect(project).toMatchObject({ trackType: 'ai-adoption', processVariant: 'rapid', stage: 'development', gateNumber: 2 });
    expect(await axe(document.body)).toHaveNoViolations();
  });

  // Owner, 2026-12-15: TRL was a bare number box here but a list with each level's description on the
  // project page. The list leaves no TRL to mistype (B-23).
  it('picks a TRL from the levels with their descriptions, as the project page does', async () => {
    const user = userEvent.setup();
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);
    expect(screen.queryByRole('spinbutton', { name: /TRL/ })).toBeNull();

    await user.click(screen.getByRole('combobox', { name: 'TRL (Technology Readiness Level, 1-9)' }));
    // Not set, then the 9 levels.
    expect(screen.getAllByRole('option')).toHaveLength(10);
    await user.click(screen.getByRole('option', { name: 'TRL 4 — Lab validation' }));
    for (const [label, value] of [['Project Name', 'Leveled'], ['Project Lead', 'Lead'], ['Description', 'Summary'], ['Sponsor', 'Sponsor']] as const) {
      await user.type(screen.getByRole('textbox', { name: label }), value);
    }
    await user.click(screen.getByRole('button', { name: 'Add Project' }));

    expect(useStore.getState().prismProjects[0]).toMatchObject({ trl: 4 });
  });

  const required = async (user: ReturnType<typeof userEvent.setup>) => {
    for (const [label, value] of [['Project Name', 'Film'], ['Project Lead', 'Lead'], ['Description', 'Summary'], ['Sponsor', 'Sponsor']] as const) {
      await user.type(screen.getByRole('textbox', { name: label }), value);
    }
    await user.click(screen.getByRole('button', { name: 'Add Project' }));
    await vi.waitFor(() => expect(useStore.getState().prismProjects).toHaveLength(1));
    return useStore.getState().prismProjects[0]!;
  };
  const pick = async (user: ReturnType<typeof userEvent.setup>, field: string, option: string) => {
    await user.click(screen.getByRole('combobox', { name: field }));
    await user.click(screen.getByRole('option', { name: option }));
  };

  it('stores both newness ratings', async () => {
    const user = userEvent.setup();
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);
    await pick(user, 'Technology Newness', 'New to us');
    await pick(user, 'Market Newness', 'Base: we sell to it today');
    expect(await required(user)).toMatchObject({ technologyNewness: 'new', marketNewness: 'base' });
  });

  it('claims no TRL and no newness that nobody chose', async () => {
    const user = userEvent.setup();
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);
    const project = await required(user);
    for (const key of ['trl', 'technologyNewness', 'marketNewness']) expect(project).not.toHaveProperty(key);
  });

  it('leaves the ratings it hides out of an AI-adoption project', async () => {
    const user = userEvent.setup();
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);
    await pick(user, 'TRL (Technology Readiness Level, 1-9)', 'TRL 4 — Lab validation');
    await pick(user, 'Track Type', 'AI Adoption');
    const project = await required(user);
    expect(project.trackType).toBe('ai-adoption');
    expect(project).not.toHaveProperty('trl');
  });

  it('gives a project leaving AI adoption a variant its track runs on', async () => {
    const user = userEvent.setup();
    render(<AddPrismProjectModal open onOpenChange={vi.fn()} trigger={TRIGGER} />);

    await user.click(screen.getByRole('combobox', { name: 'Track Type' }));
    await user.click(screen.getByRole('option', { name: 'AI Adoption' }));
    await user.click(screen.getByRole('combobox', { name: 'Track Type' }));
    await user.click(screen.getByRole('option', { name: 'Commercial' }));

    const variant = screen.getByRole('combobox', { name: 'Process Variant' });
    expect(variant).toHaveTextContent('Full');
    expect(variant).toBeEnabled();
    await user.click(variant);
    expect(screen.queryByRole('option', { name: 'RAPID' })).toBeNull();
  });
});
