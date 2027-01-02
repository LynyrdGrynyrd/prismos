import { webcrypto } from 'node:crypto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { MATERIALS_SET } from '@/composition/demo/materials-set';
import { localStorageDAL, resetStorageFailuresForTests } from '@/composition/data/dal-client';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';
import { CapacityPlanner } from '../CapacityPlanner';

vi.mock('next/link', () => ({ default: 'a' }));

const matchMedia = window.matchMedia;
const { portfolio, projects } = MATERIALS_SET;
const readPlan = () => useStore.getState().portfolioSettings.capacityPlan;

describe('CapacityPlanner', () => {
  beforeEach(async () => {
    vi.stubGlobal('matchMedia', matchMedia);
    window.localStorage.clear();
    resetStorageFailuresForTests();
    setDAL(localStorageDAL);
    useStore.setState({ isHydrated: true, loadFailures: [], viewerRole: null, prismProjects: projects });
    await localStorageDAL.portfolio.upsert(portfolio);
    await useStore.getState().loadPortfolio();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    resetDALForTests();
    useStore.setState(useStore.getInitialState());
  });

  it.each(['2026-12-24', '2027-01-08'])('opens the dashboard’s next clash as of %s and keeps earlier weeks reachable', async (today) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${today}T12:00:00`) });
    const user = userEvent.setup();
    const plan = readPlan()!;
    const earlier = { id: 'earlier', personId: 'tm-gl', projectId: 'proj-pcr-color-concentrate', monday: '2026-12-14', weeks: 1, hours: 30 };
    const capacityPlan = { ...plan, assignments: [...plan.assignments, earlier] };
    useStore.setState({ prismPortfolio: { ...portfolio, settings: { ...portfolio.settings, capacityPlan } } });
    render(<CapacityPlanner />);
    const clashes = within(screen.getByRole('region', { name: 'Staffing clashes' }));
    expect(clashes.getByText('Week of Jan 4, 2027')).toBeVisible();
    expect(clashes.getByText('Kenji Watanabe')).toBeVisible();
    await user.click(clashes.getByRole('button', { name: 'Previous clash' }));
    expect(clashes.getByText('Week of Dec 14, 2026')).toBeVisible();
    expect(clashes.getByText('Grace Liu')).toBeVisible();
  });

  it('shows who is short and why, then persists a change to the assignment', async () => {
    const user = userEvent.setup();
    const { container } = render(<CapacityPlanner />);
    const alert = within(screen.getByRole('region', { name: 'Staffing clashes' }));
    expect(alert.getByText('8 h short')).toBeVisible();
    expect(alert.getByText(/Kenji Watanabe/)).toBeVisible();
    expect(alert.getByText(/Halogen-Free Flame-Retardant PA6/)).toBeVisible();
    expect(alert.getByText(/Laser-Marking Additive/)).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole('button', { name: /Edit assignment for Kenji Watanabe on Laser/ }));
    // The first editor opens after a lazy import, which can take longer than one second on a busy worker.
    const dialog = within(await screen.findByRole('dialog', {}, { timeout: 5_000 }));
    const hours = dialog.getByLabelText('Hours per week');
    await user.clear(hours);
    await user.type(hours, '8');
    await user.click(dialog.getByRole('button', { name: 'Save assignment' }));
    expect(await screen.findByText('No staffing clashes')).toBeVisible();
    const stored = await localStorageDAL.portfolio.get();
    expect(stored?.settings.capacityPlan?.assignments.find((work) => work.id === 'mark-test')?.hours).toBe(8);
  }, 15_000);

  it('adjusts hours from the clash, previews the load before saving and returns focus to the result', async () => {
    const user = userEvent.setup();
    render(<CapacityPlanner />);
    const clashes = screen.getByRole('region', { name: 'Staffing clashes' });
    await user.click(within(clashes).getByRole('button', { name: /Adjust Kenji Watanabe on Laser/ }));
    const dialog = within(await screen.findByRole('dialog', {}, { timeout: 5_000 }));
    const impact = dialog.getByRole('status');
    expect(impact).toHaveTextContent('Kenji Watanabe · Laser-Marking Additive for Dark Polymers');
    expect(impact).toHaveTextContent('8 h short');
    expect(impact).toHaveTextContent('40 h needed');
    expect(impact).toHaveTextContent('32 h available');
    const hours = dialog.getByLabelText('Hours per week');
    await user.clear(hours);
    expect(impact).toBeEmptyDOMElement();
    await user.type(hours, '8');
    expect(impact).toHaveTextContent('Within capacity');
    expect(impact).toHaveTextContent('32 h needed');
    expect(readPlan()).toEqual(portfolio.settings.capacityPlan);
    await user.keyboard('{Enter}');
    expect(await screen.findByText('No staffing clashes')).toBeVisible();
    await waitFor(() => expect(clashes).toHaveFocus());
  }, 15_000);

  it('checks all weeks of a draft for the selected person, withholding invalid or duplicate bookings', async () => {
    const user = userEvent.setup();
    render(<CapacityPlanner />);
    await user.click(screen.getByRole('button', { name: /Edit assignment for Kenji Watanabe on Laser/ }));
    const dialog = within(await screen.findByRole('dialog'));
    const impact = dialog.getByRole('status');
    await user.selectOptions(dialog.getByLabelText('Person'), dialog.getByRole('option', { name: /Grace Liu/ }));
    expect(impact).toHaveTextContent('Within capacity');
    expect(impact).toHaveTextContent('16 h needed');
    fireEvent.change(dialog.getByLabelText('Weeks'), { target: { value: '2' } });
    expect(impact).toHaveTextContent('Jan 11, 2027');
    expect(impact).toHaveTextContent('8 h short');
    await user.selectOptions(dialog.getByLabelText('Project'), dialog.getByRole('option', { name: /PCR-Ready/ }));
    expect(impact).toBeEmptyDOMElement();
  });

  it('compares a full handoff week by week before saving the same hours to a different person', async () => {
    const user = userEvent.setup();
    render(<CapacityPlanner />);
    await user.click(screen.getByRole('button', { name: /Adjust Kenji Watanabe on Laser/ }));
    const modal = await screen.findByRole('dialog', {}, { timeout: 5_000 });
    const dialog = within(modal);
    expect(dialog.getByRole('option', { name: /Kenji Watanabe.*8 h short/ })).toBeInTheDocument();
    expect(dialog.getByRole('option', { name: /Aisha Bello.*16 h short/ })).toBeInTheDocument();
    await user.selectOptions(dialog.getByLabelText('Person'), dialog.getByRole('option', { name: /Grace Liu.*8 h left/ }));
    expect(dialog.getByRole('status')).toHaveTextContent('1 clash resolved');
    await user.click(dialog.getByText('Weekly impact'));
    expect(dialog.getByText('40 h → 24 h')).toBeVisible();
    expect(dialog.getByText('0 h → 16 h')).toBeVisible();
    expect(await axe(modal)).toHaveNoViolations();
    fireEvent.change(dialog.getByLabelText('Weeks'), { target: { value: '2' } });
    expect(dialog.getByRole('status')).toHaveTextContent('1 new clash');
    expect(dialog.getByText('16 h → 32 h')).toBeVisible();
    fireEvent.change(dialog.getByLabelText('Weeks'), { target: { value: '1' } });
    expect(readPlan()).toEqual(portfolio.settings.capacityPlan);
    await user.click(dialog.getByRole('button', { name: 'Save assignment' }));
    expect(await screen.findByText('No staffing clashes')).toBeVisible();
    const stored = (await localStorageDAL.portfolio.get())?.settings.capacityPlan?.assignments;
    expect(stored).toEqual(portfolio.settings.capacityPlan?.assignments.map((work) =>
      work.id === 'mark-test' ? { ...work, personId: 'tm-gl' } : work));
  }, 15_000);

  it('distinguishes a duplicate booking from insufficient hours and leaves the plan untouched on discard', async () => {
    const user = userEvent.setup();
    render(<CapacityPlanner />);
    await user.click(screen.getByRole('button', { name: /Adjust Kenji Watanabe on Halogen/ }));
    const dialog = within(await screen.findByRole('dialog', {}, { timeout: 5_000 }));
    await user.selectOptions(dialog.getByLabelText('Person'), dialog.getByRole('option', { name: /Aisha Bello.*Already assigned/ }));
    expect(dialog.getByRole('status')).toBeEmptyDOMElement();
    expect(dialog.getByText(/already assigned to that project/)).toBeVisible();
    expect(dialog.queryByText('Weekly impact')).toBeNull();
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: /Discard/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(readPlan()).toEqual(portfolio.settings.capacityPlan);
  }, 15_000);

  it('keeps the person, availability and a complete week together on narrow screens', async () => {
    vi.stubGlobal('innerWidth', 390);
    const user = userEvent.setup();
    render(<CapacityPlanner />);
    const table = within(screen.getByRole('table'));
    expect(table.getAllByRole('columnheader')).toHaveLength(2);
    expect(table.getByRole('columnheader', { name: 'Jan 4, 2027' })).toBeVisible();
    expect(table.getByRole('row', { name: /Kenji/ })).toHaveTextContent('32 h available');
    await user.click(screen.getByRole('button', { name: 'Next week' }));
    expect(table.getByRole('columnheader', { name: 'Jan 11, 2027' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Previous week' }));
    expect(table.getByRole('columnheader', { name: 'Jan 4, 2027' })).toBeVisible();
  });

  it('keeps read-only team members out of both editors and refuses writes in the store', async () => {
    const fetchRoster = vi.fn();
    vi.stubGlobal('fetch', fetchRoster);
    useStore.setState({ viewerRole: 'evaluator', viewer: { id: 'reader', name: 'Read Only' } });
    render(<CapacityPlanner />);
    expect(screen.getByText('8 h short')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Assign work|Add person|Edit|Adjust/ })).toBeNull();
    await expect(useStore.getState().saveCapacityPlan({ people: [], assignments: [] }, useStore.getState().prismPortfolio)).resolves.toBe(false);
    expect(readPlan()).toEqual(portfolio.settings.capacityPlan);
    expect(fetchRoster).not.toHaveBeenCalled();
  });

  it('lets a director prefill a person once, keeping account details and access roles outside the saved plan', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('crypto', webcrypto);
    const member = { id: 'member-72', name: 'Ari North', email: 'ari@example.test', role: 'viewer', twoFactorEnabled: true };
    const fetchRoster = vi.fn(async () => Response.json([
      member, { id: 'member-81', name: 'Blair West' }, { id: 'member-89', name: 'email-only@example.test' },
    ]));
    vi.stubGlobal('fetch', fetchRoster);
    useStore.setState({ viewerRole: 'director', viewer: { id: 'director', name: 'Chris' } });
    render(<CapacityPlanner />);
    expect(fetchRoster).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Add person' }));
    const dialog = within(await screen.findByRole('dialog'));
    const option = await dialog.findByRole('option', { name: 'Ari North' });
    expect(fetchRoster).toHaveBeenCalledWith('/api/dal/members', expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(dialog.queryByText(/@example.test/)).toBeNull();
    await user.selectOptions(dialog.getByLabelText('Team member'), option);
    expect(dialog.getByLabelText('Name')).toHaveValue('Ari North');
    expect(dialog.getByLabelText('Role')).toHaveValue('');
    await user.type(dialog.getByLabelText('Role'), 'Design');
    await user.type(dialog.getByLabelText('Available hours per week'), '18');
    await user.click(dialog.getByRole('button', { name: 'Save person' }));
    expect(await screen.findByText('Design')).toBeVisible();
    const stored = (await localStorageDAL.portfolio.get())?.settings.capacityPlan?.people.at(-1);
    expect(stored).toEqual({ id: expect.any(String), name: 'Ari North', role: 'Design', availableHours: 18 });
    expect(stored?.id).not.toContain(member.id);
    member.name = 'Ari Stone';
    await user.click(screen.getByRole('button', { name: 'Add person' }));
    const next = within(await screen.findByRole('dialog'));
    expect(await next.findByRole('option', { name: 'Blair West' })).toBeEnabled();
    expect(next.queryByRole('option', { name: /Ari/ })).toBeNull();
    expect(fetchRoster).toHaveBeenCalledTimes(2);
  });

  it('prefills a team member without crypto.subtle on plain HTTP origins', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('crypto', { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) });
    vi.stubGlobal('fetch', vi.fn(async () => Response.json([{ id: 'member-http', name: 'Sam River' }])));
    useStore.setState({ viewerRole: 'director', viewer: { id: 'director', name: 'Chris' } });
    render(<CapacityPlanner />);
    await user.click(screen.getByRole('button', { name: 'Add person' }));
    const dialog = within(await screen.findByRole('dialog'));
    const option = await dialog.findByRole('option', { name: 'Sam River' });
    await user.selectOptions(dialog.getByLabelText('Team member'), option);
    expect(dialog.getByLabelText('Name')).toHaveValue('Sam River');
  });

  it('keeps manual staffing available when the director cannot load the roster', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })));
    useStore.setState({ viewerRole: 'director', viewer: { id: 'director', name: 'Chris' } });
    render(<CapacityPlanner />);
    await user.click(screen.getByRole('button', { name: 'Add person' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(await dialog.findByText(/Team unavailable/)).toBeVisible();
    await user.type(dialog.getByLabelText('Name'), 'Morgan');
    await user.type(dialog.getByLabelText('Available hours per week'), '15');
    await user.click(dialog.getByRole('button', { name: 'Save person' }));
    expect(await screen.findByText('Morgan')).toBeVisible();
  });

  it('books a new person, checks the hours, then releases the assignment', async () => {
    const fetchRoster = vi.fn();
    vi.stubGlobal('fetch', fetchRoster);
    const user = userEvent.setup();
    render(<CapacityPlanner />);
    await user.click(screen.getByRole('button', { name: 'Add person' }));
    const person = within(await screen.findByRole('dialog'));
    expect(person.queryByLabelText('Team member')).toBeNull();
    expect(fetchRoster).not.toHaveBeenCalled();
    await user.type(person.getByLabelText('Name'), 'Ari North');
    await user.type(person.getByLabelText('Available hours per week'), '10');
    await user.click(person.getByRole('button', { name: 'Save person' }));
    expect(await screen.findByText('Ari North')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Assign work' }));
    const work = within(await screen.findByRole('dialog'));
    await user.selectOptions(work.getByLabelText('Person'), work.getByRole('option', { name: /Ari North/ }));
    await user.selectOptions(work.getByLabelText('Project'), 'proj-hffr-pa6');
    fireEvent.change(work.getByLabelText('First Monday'), { target: { value: '2027-01-11' } });
    await user.type(work.getByLabelText('Hours per week'), '14');
    await user.click(work.getByRole('button', { name: 'Save assignment' }));
    await user.click(await screen.findByRole('button', { name: 'Next clash' }));
    expect(screen.getByText('4 h short')).toBeVisible();
    await user.click(screen.getByRole('button', { name: /Edit assignment for Ari North/ }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove assignment' }));
    expect(screen.queryByRole('button', { name: /Edit assignment for Ari North/ })).toBeNull();
    expect((await localStorageDAL.portfolio.get())?.settings.capacityPlan?.assignments).toEqual(portfolio.settings.capacityPlan?.assignments);
  });

  it('withholds an incomplete plan and blocks writes based on missing or stale data', async () => {
    const empty = { people: [], assignments: [] };
    const base = useStore.getState().prismPortfolio;
    await useStore.getState().setGridlockThreshold(15);
    await expect(useStore.getState().saveCapacityPlan(empty, base)).resolves.toBe(false);
    useStore.setState({ loadFailures: ['projects'] });
    render(<CapacityPlanner />);
    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.queryByText('No staffing clashes')).toBeNull();
    await expect(useStore.getState().saveCapacityPlan(empty, useStore.getState().prismPortfolio)).resolves.toBe(false);
    expect(readPlan()).toEqual(portfolio.settings.capacityPlan);
  });

  it('previews a dragged move, leaves the DAL untouched until confirmation, and saves the same booking', async () => {
    const user = userEvent.setup();
    render(<CapacityPlanner />);
    const timeline = within(screen.getByRole('region', { name: 'Weekly hours' }));
    const booking = timeline.getByRole('button', { name: /Move Laser-Marking.*Kenji.*Jan 4/ });
    const destination = timeline.getByRole('row', { name: /Grace Liu/ }).querySelector('[data-week="2027-01-04"]')!;
    const dataTransfer = { setData: vi.fn() };
    fireEvent.dragStart(booking, { dataTransfer });
    fireEvent.dragOver(destination, { dataTransfer });
    fireEvent.drop(destination, { dataTransfer });
    const dialog = within(await screen.findByRole('dialog', { name: 'Move assignment' }, { timeout: 5_000 }));
    expect(dialog.getByLabelText('Person')).toHaveValue('tm-gl');
    expect(dialog.getByLabelText('First Monday')).toHaveValue('2027-01-04');
    expect(dialog.getByRole('status')).toHaveTextContent('1 clash resolved');
    expect(dialog.getByRole('status')).toHaveTextContent('Shortage 8 h → 0 h');
    expect(dialog.getByText('40 h → 24 h')).toBeVisible();
    expect(dialog.getByText('0 h → 16 h')).toBeVisible();
    expect((await localStorageDAL.portfolio.get())?.settings.capacityPlan).toEqual(portfolio.settings.capacityPlan);
    await user.click(dialog.getByRole('button', { name: 'Save move' }));
    expect(await screen.findByText('No staffing clashes')).toBeVisible();
    expect((await localStorageDAL.portfolio.get())?.settings.capacityPlan?.assignments).toEqual(
      portfolio.settings.capacityPlan?.assignments.map((record) => record.id === 'mark-test' ? { ...record, personId: 'tm-gl' } : record),
    );
  }, 15_000);

  it('browses unbooked weeks and uses the keyboard from a project row to move the whole assignment', async () => {
    const user = userEvent.setup();
    render(<CapacityPlanner />);
    const timeline = within(screen.getByRole('region', { name: 'Weekly hours' }));
    await user.click(timeline.getByRole('button', { name: 'Projects' }));
    const booking = timeline.getByRole('button', { name: /Move Laser-Marking.*Kenji.*Jan 4/ });
    booking.focus();
    await user.keyboard('{Enter}');
    const dialog = within(await screen.findByRole('dialog', { name: 'Move assignment' }, { timeout: 5_000 }));
    expect(dialog.getByRole('button', { name: 'Save move' })).toBeDisabled();
    fireEvent.change(dialog.getByLabelText('First Monday'), { target: { value: '2027-02-15' } });
    expect(dialog.getByText('0 h → 16 h')).toBeVisible();
    await user.click(dialog.getByRole('button', { name: 'Save move' }));
    expect(await screen.findByText('No staffing clashes')).toBeVisible();
    fireEvent.change(timeline.getByLabelText('Go to date'), { target: { value: '2027-02-11' } });
    expect(timeline.getByRole('columnheader', { name: 'Feb 8, 2027' })).toBeVisible();
    expect(timeline.getByRole('button', { name: /Move Laser-Marking.*Kenji.*Feb 15/ })).toBeVisible();
    expect((await localStorageDAL.portfolio.get())?.settings.capacityPlan?.assignments.find((work) => work.id === 'mark-test')?.monday).toBe('2027-02-15');
  }, 15_000);

  it('refuses a duplicate and a stale move, and offers no move controls to a viewer', async () => {
    const user = userEvent.setup();
    render(<CapacityPlanner />);
    const timeline = within(screen.getByRole('region', { name: 'Weekly hours' }));
    await user.click(timeline.getByRole('button', { name: /Move Halogen.*Kenji.*Jan 4/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Move assignment' }, { timeout: 5_000 }));
    await user.selectOptions(dialog.getByLabelText('Person'), 'tm-ab');
    expect(dialog.getByText(/already assigned to that project/)).toBeVisible();
    expect(dialog.getByRole('button', { name: 'Save move' })).toBeDisabled();
    await user.selectOptions(dialog.getByLabelText('Person'), 'tm-gl');
    expect(dialog.getByRole('status')).toHaveTextContent('1 new clash');
    const latest = { ...portfolio, updatedAt: '2030-05-01T00:00:00Z' };
    window.localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(latest));
    await user.click(dialog.getByRole('button', { name: 'Save move' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Staffing could not be saved');
    expect((await localStorageDAL.portfolio.get())?.settings.capacityPlan).toEqual(portfolio.settings.capacityPlan);
    cleanup();
    useStore.setState({ viewerRole: 'viewer' });
    render(<CapacityPlanner />);
    expect(screen.queryByRole('button', { name: /^Move / })).toBeNull();
    expect(document.querySelector('[draggable="true"]')).toBeNull();
  }, 15_000);
});
