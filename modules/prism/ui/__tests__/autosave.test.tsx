import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { DalHttpError } from '@/composition/data/dal-http-error';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject } from '@/modules/projects/model';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { ProjectCanvas } from '../ProjectCanvas';
import { ProjectCharterCard } from '../ProjectCharterCard';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const BRIEF = { productDescription: 'Old product', targetMarket: 'Old market', valueProposition: '', technicalApproach: '', competitiveLandscape: '' };
const CHARTER = { marketProblem: 'Old problem', targetSegment: '', proposedSolution: '', valueProposition: '', estimatedResources: '', pathToMarket: '', hseNotes: '' };

/** The stored project, behind the version check the database answers with. */
let server: PrismProject;
let online: boolean;
let base: string;
let clock: number;
/** A new project per test: a choice left open is kept for its project. */
let id = 'p0';
let count = 0;
const update = vi.fn();

/** A colleague's save, from another browser. */
function colleague(change: Partial<PrismProject>) {
  server = { ...server, ...change, updatedAt: `2027-01-01T00:00:${String(clock++).padStart(2, '0')}.000Z` };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const stored = () => ({ product: server.canvas?.productDescription, market: server.canvas?.targetMarket });

beforeEach(async () => {
  vi.useFakeTimers();
  clock = 10;
  id = `p${++count}`;
  online = true;
  toast.error.mockReset();
  server = makeProject({ id, name: 'PA6', canvas: BRIEF, charter: CHARTER });
  base = server.updatedAt;
  update.mockReset();
  update.mockImplementation(async (_id: string, project: PrismProject) => {
    if (!online) throw new TypeError('Failed to fetch');
    if (base !== server.updatedAt) {
      base = server.updatedAt;
      throw new DalHttpError('DAL API error 409', 409, server);
    }
    server = project;
    base = project.updatedAt;
  });
  resetPrismProjectWriteQueueForTests();
  setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, list: async () => [server], update } });
  await useStore.getState().loadPrismData();
  useStore.setState({ viewerRole: null });
});

afterEach(() => {
  cleanup();
  resetDALForTests();
  resetPrismProjectWriteQueueForTests();
  vi.useRealTimers();
});

describe('autosave when someone else changed the same text', () => {
  async function clash() {
    const view = render(<ProjectCanvas projectId={id} />);
    colleague({ canvas: { ...BRIEF, productDescription: 'Their product', targetMarket: 'Their market' } });
    type('Product Description', 'My product');
    await wait(1_500);
    return view;
  }

  it('stops, keeps what was typed, and shows their version beside it', async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { container } = await clash();
    expect(screen.getByLabelText('Product Description')).toHaveValue('My product');
    const theirs = screen.getByRole('group', { name: 'Their version: Product Description' });
    expect(theirs).toHaveTextContent('Their product');
    expect(screen.getByRole('alert')).toHaveTextContent('Someone else changed this brief');
    // The field only they changed shows their text.
    expect(screen.getByLabelText('Target Market')).toHaveValue('Their market');

    // Not on its own, however long it waits, nor for more typing, nor as the tab closes.
    await wait(120_000);
    type('Product Description', 'My product, longer');
    await wait(5_000);
    fireEvent(window, new Event('pagehide'));
    await wait(1_000);
    expect(update).toHaveBeenCalledTimes(1);
    expect(stored()).toEqual({ product: 'Their product', market: 'Their market' });
    // The card says it; no toast claims the text was undone.
    expect(toast.error).not.toHaveBeenCalled();
    vi.useRealTimers();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('saves mine when I keep it, over the field I chose and nothing else of theirs', async () => {
    await clash();
    fireEvent.click(screen.getByRole('button', { name: 'Keep mine: Product Description' }));
    expect(screen.queryByRole('alert')).toBeNull();
    await wait(1_500);
    expect(stored()).toEqual({ product: 'My product', market: 'Their market' });
  });

  it('takes theirs when I choose it, and saves nothing', async () => {
    await clash();
    fireEvent.click(screen.getByRole('button', { name: 'Use theirs: Product Description' }));
    expect(screen.getByLabelText('Product Description')).toHaveValue('Their product');
    await wait(1_500);
    expect(screen.getByLabelText('Product Description')).toHaveFocus();
    expect(update).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    // Autosave is back on.
    type('Value Proposition', 'New value');
    await wait(1_500);
    expect(server.canvas).toMatchObject({ productDescription: 'Their product', valueProposition: 'New value' });
  });

  it('still holds my text and theirs after a look at another page', async () => {
    const { unmount } = await clash();
    unmount();
    await wait(1_000);
    expect(stored().product).toBe('Their product');
    // They went on writing meanwhile, and this browser has read it.
    act(() => useStore.setState((state) => ({ prismProjects: state.prismProjects.map((p) => ({ ...p, canvas: { ...p.canvas, productDescription: 'Their product, again' } })) })));
    render(<ProjectCanvas projectId={id} />);
    expect(screen.getByLabelText('Product Description')).toHaveValue('My product');
    expect(screen.getByRole('group', { name: 'Their version: Product Description' })).toHaveTextContent('Their product, again');
  });

  it('works the same on the charter', async () => {
    render(<ProjectCharterCard projectId={id} />);
    colleague({ charter: { ...CHARTER, marketProblem: 'Their problem' } });
    type('Market Problem', 'My problem');
    await wait(120_000);
    expect(screen.getByRole('group', { name: 'Their version: Market Problem' })).toHaveTextContent('Their problem');
    expect(server.charter?.marketProblem).toBe('Their problem');
    expect(update).toHaveBeenCalledTimes(1);
  });
});

describe('autosave when they changed something else in the project', () => {
  it('saves my text on top of their change, with nothing to choose', async () => {
    render(<ProjectCanvas projectId={id} />);
    colleague({ description: 'Their description' });
    type('Product Description', 'My product');
    await wait(10_000);
    expect(stored().product).toBe('My product');
    expect(server.description).toBe('Their description');
    expect(update).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('group', { name: /^Their version/ })).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe('autosave when a save fails', () => {
  it('keeps the text, tries again at a slowing pace with one message, and saves once it can', async () => {
    render(<ProjectCanvas projectId={id} />);
    online = false;
    type('Product Description', 'Typed offline');
    const tries: number[] = [];
    for (let second = 0; second < 120; second++) {
      await wait(1_000);
      tries[second] = update.mock.calls.length;
    }
    expect(screen.getByLabelText('Product Description')).toHaveValue('Typed offline');
    // Two minutes: about 2, 4, 8, 16, 32 and 60 seconds apart, not one a second.
    expect(tries.at(-1)).toBeGreaterThanOrEqual(5);
    expect(tries.at(-1)).toBeLessThanOrEqual(7);
    expect(tries[119]! - tries[59]!).toBeLessThanOrEqual(2);
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.getAllByText('Not saved yet. Trying again.')).toHaveLength(1);

    online = true;
    type('Target Market', 'Typed later');
    await wait(61_000);
    expect(stored()).toEqual({ product: 'Typed offline', market: 'Typed later' });
    expect(screen.queryByText('Not saved yet. Trying again.')).toBeNull();
  });

  it('leaves the message about any other change in the same save to the queue', async () => {
    render(<ProjectCanvas projectId={id} />);
    online = false;
    type('Product Description', 'Typed offline');
    await wait(600);
    act(() => useStore.getState().updatePrismProject(id, { description: 'Changed too' }));
    await wait(1_000);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Product Description')).toHaveValue('Typed offline');
    expect(useStore.getState().prismProjects[0]!.description).toBe('A test project');
  });

  it('says once that the session ended, with the way back in', async () => {
    render(<ProjectCanvas projectId={id} />);
    update.mockImplementation(async () => {
      throw new DalHttpError('DAL API error 401', 401);
    });
    type('Product Description', 'Typed signed out');
    await wait(60_000);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('You were signed out'), expect.objectContaining({ action: expect.objectContaining({ label: 'Sign in' }) }));
    expect(screen.getByLabelText('Product Description')).toHaveValue('Typed signed out');
  });
});

describe('two cards on one page', () => {
  it('each keeps its own text through one refused save', async () => {
    render(
      <>
        <ProjectCanvas projectId={id} />
        <section aria-label="Charter">
          <ProjectCharterCard projectId={id} />
        </section>
      </>,
    );
    colleague({ canvas: { ...BRIEF, productDescription: 'Their product' } });
    type('Product Description', 'My product');
    type('Market Problem', 'My problem');
    await wait(10_000);
    // The charter had no rival, so it is saved; the brief waits for a choice.
    expect(server.charter?.marketProblem).toBe('My problem');
    expect(stored().product).toBe('Their product');
    expect(screen.getByLabelText('Product Description')).toHaveValue('My product');
    expect(within(screen.getByRole('region', { name: 'Charter' })).queryByRole('alert')).toBeNull();
  });
});

describe('closing the tab', () => {
  /** Whether the page may close without the browser asking first. */
  const closes = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true'));
  afterEach(() => vi.unstubAllEnvs());

  it('sends the last words at once, and asks until they are stored', async () => {
    render(<ProjectCanvas projectId={id} />);
    type('Product Description', 'Last words');
    await wait(300);
    expect(update).not.toHaveBeenCalled();
    expect(closes()).toBe(false);
    expect(update).toHaveBeenCalledTimes(1);
    await wait(100);
    expect(stored().product).toBe('Last words');
    expect(closes()).toBe(true);
  });

  it('asks while text waits for a choice, and no longer once it is made', async () => {
    render(<ProjectCanvas projectId={id} />);
    colleague({ canvas: { ...BRIEF, productDescription: 'Their product' } });
    type('Product Description', 'My product');
    await wait(2_000);
    expect(screen.getByRole('alert')).toHaveTextContent('It is not saved until you choose');
    expect(closes()).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Use theirs: Product Description' }));
    expect(closes()).toBe(true);
  });

  it('still asks once the page with the choice was left, until the project is gone', async () => {
    const { unmount } = render(<ProjectCanvas projectId={id} />);
    colleague({ canvas: { ...BRIEF, productDescription: 'Their product' } });
    type('Product Description', 'My product');
    await wait(2_000);
    unmount();
    expect(closes()).toBe(false);
    // Without the project there is no card left to choose in.
    const { prismProjects } = useStore.getState();
    useStore.setState({ prismProjects: [] });
    expect(closes()).toBe(true);
    useStore.setState({ prismProjects });

    const back = render(<ProjectCanvas projectId={id} />);
    fireEvent.click(screen.getByRole('button', { name: 'Use theirs: Product Description' }));
    back.unmount();
    expect(closes()).toBe(true);
  });

  it.each([['a team', 'true'], ['this browser', 'false']])('asks while a failed save waits for its next try, for %s', async (_who, authOn) => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', authOn);
    render(<ProjectCharterCard projectId={id} />);
    online = false;
    type('Market Problem', 'My problem');
    await wait(8_000);
    expect(screen.getByText('Not saved yet. Trying again.')).toBeInTheDocument();
    expect(closes()).toBe(false);

    online = true;
    await wait(61_000);
    expect(server.charter?.marketProblem).toBe('My problem');
    expect(closes()).toBe(true);
  });
});
