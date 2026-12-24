import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { PipelinePageContent } from '../PipelinePageContent';

/** Next gives a component a replaced address later, in a transition: `deliver` is that moment. */
const address = vi.hoisted(() => ({ seen: '', listeners: new Set<() => void>() }));
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  const subscribe = (listener: () => void) => {
    address.listeners.add(listener);
    return () => address.listeners.delete(listener);
  };
  return {
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, () => address.seen)),
  };
});
const deliver = (query = window.location.search) =>
  act(() => {
    address.seen = query;
    for (const listener of address.listeners) listener();
  });
/** Opens the pipeline at an address, as a link or a reload does. */
function openAt(query: string) {
  window.history.replaceState(null, '', `/pipeline${query}`);
  address.seen = query;
  return render(<PipelinePageContent />);
}

const PROJECTS = [
  makeProject({ id: 'a', name: 'Alpha', stage: 'development', innovationType: 'incremental' }),
  makeProject({ id: 'b', name: 'Beta', stage: 'development', innovationType: 'adjacent' }),
  makeProject({ id: 'c', name: 'Gamma', stage: 'scoping', innovationType: 'incremental' }),
];

function rowNames() {
  return within(screen.getByRole('table')).getAllByRole('row').slice(1).map((r) => within(r).getByRole('link').textContent);
}

describe('PipelinePageContent', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [] });
    window.history.replaceState(null, '', '/pipeline');
    address.seen = '';
  });

  it('offers Add Project only to a role that may add one (D-02)', () => {
    useStore.setState({ prismProjects: [], viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<PipelinePageContent />);
    expect(screen.queryByRole('button', { name: 'Add Project' })).toBeNull();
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
    openAt('?stage=development&type=incremental');

    expect(rowNames()).toEqual(['Alpha']);
  });

  it('leaves an AI-adoption project out of an innovation-type filter (S-12)', () => {
    const copilot = { ...PROJECTS[0]!, id: 'ai', name: 'Formulation Copilot', trackType: 'ai-adoption' as const, processVariant: 'rapid' as const };
    useStore.setState({ prismProjects: [...PROJECTS, copilot] });
    openAt('?type=incremental');

    expect(rowNames()).toEqual(['Alpha', 'Gamma']);
  });

  it('filters by status', () => {
    useStore.setState({ prismProjects: [...PROJECTS, makeProject({ id: 'k', name: 'Killed One', status: 'killed' })] });
    openAt('?status=killed');

    expect(rowNames()).toEqual(['Killed One']);
  });

  it('filters by search query', async () => {
    useStore.setState({ prismProjects: PROJECTS });
    render(<PipelinePageContent />);

    await userEvent.type(screen.getByPlaceholderText('Search projects...'), 'alp');

    expect(rowNames()).toEqual(['Alpha']);
  });

  it('offers Clear filters when the filters leave no project (U-12)', async () => {
    useStore.setState({ prismProjects: PROJECTS });
    openAt('?stage=launch');

    expect(screen.getByText('No projects match your filters')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(rowNames()).toHaveLength(3);
  });

  it('focuses the search once Clear filters has gone with the filters (B-30)', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: PROJECTS });
    render(<PipelinePageContent />);
    const search = screen.getByPlaceholderText('Search projects...');

    await user.type(search, 'zzzzqqq');
    screen.getByRole('button', { name: 'Clear filters' }).focus();
    await user.keyboard('{Enter}');

    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
    expect(search).toHaveFocus();
    expect(search).toHaveValue('');
  });

  it('writes the search, the sort and the layout to the address, and opens the same way from it', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: PROJECTS });
    const { unmount } = render(<PipelinePageContent />);
    await user.type(screen.getByPlaceholderText('Search projects...'), 'a');
    await user.click(screen.getByRole('button', { name: 'Name' }));
    expect(rowNames()).toEqual(['Gamma', 'Beta', 'Alpha']);
    expect(window.location.search).toBe('?q=a&dir=desc');
    unmount();

    openAt(window.location.search);
    expect(screen.getByPlaceholderText('Search projects...')).toHaveValue('a');
    expect(rowNames()).toEqual(['Gamma', 'Beta', 'Alpha']);
  });

  it('keeps what is typed when Next delivers an earlier address late', async () => {
    const user = userEvent.setup();
    useStore.setState({ prismProjects: PROJECTS });
    render(<PipelinePageContent />);
    const search = screen.getByPlaceholderText('Search projects...');

    await user.type(search, 'be');
    const early = window.location.search;
    await user.type(search, 'ta');
    deliver(early);
    expect(search).toHaveValue('beta');
    deliver();
    expect(search).toHaveValue('beta');
  });

  it("drops a chart link's query when Clear filters is pressed", async () => {
    useStore.setState({ prismProjects: PROJECTS });
    openAt('?stage=launch');

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(window.location.href).toMatch(/\/pipeline$/);
  });

  it('takes the filters of a new link, and Back brings the earlier ones', () => {
    useStore.setState({ prismProjects: PROJECTS });
    openAt('?stage=scoping');
    expect(rowNames()).toEqual(['Gamma']);

    deliver('?stage=development');
    expect(rowNames()).toEqual(['Alpha', 'Beta']);
    deliver('?stage=scoping');
    expect(rowNames()).toEqual(['Gamma']);
    deliver('');
    expect(rowNames()).toHaveLength(3);
  });

  it('leaves killed and completed projects out, says how many, and shows them in one click', async () => {
    const user = userEvent.setup();
    useStore.setState({
      prismProjects: [...PROJECTS, makeProject({ id: 'k', name: 'Killed One', status: 'killed' }), makeProject({ id: 'd', name: 'Done One', status: 'completed' })],
    });
    render(<PipelinePageContent />);
    expect(rowNames()).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(screen.getByRole('status')).toHaveTextContent('3 of 5 projects');
    expect(screen.queryByRole('button', { name: /^Clear/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Show 2 killed or completed' }));
    expect(rowNames()).toEqual(['Alpha', 'Beta', 'Done One', 'Gamma', 'Killed One']);
    expect(screen.getByRole('status')).toHaveTextContent('5 of 5 projects');
    expect(window.location.search).toBe('?status=all');

    await user.click(screen.getByRole('button', { name: 'Hide killed and completed' }));
    expect(rowNames()).toHaveLength(3);
    expect(window.location.search).toBe('');
  });

  it('says so when every project has ended, and offers no filter to clear', () => {
    useStore.setState({ prismProjects: [makeProject({ status: 'killed' })] });
    render(<PipelinePageContent />);
    expect(screen.getByText('No projects under way')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show 1 killed or completed' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });

  it('lets the toolbar wrap on a phone, so the view toggle stays on screen (B-12)', () => {
    useStore.setState({ prismProjects: PROJECTS });
    render(<PipelinePageContent />);

    const toolbar = screen.getByRole('button', { name: 'Export CSV' }).parentElement!;
    expect(toolbar).toContainElement(screen.getByRole('button', { name: 'Grid view' }));
    expect(toolbar).toHaveClass('flex-wrap');
  });

  it('says no project matches in the Page view too, and offers Clear filters (B-14)', async () => {
    useStore.setState({ prismProjects: PROJECTS });
    render(<PipelinePageContent />);
    await userEvent.click(screen.getByRole('button', { name: 'Portfolio on a Page view' }));

    await userEvent.type(screen.getByPlaceholderText('Search projects...'), 'zzzz');
    expect(screen.getByText('No projects match your filters')).toBeInTheDocument();
    expect(screen.queryByText('No projects yet.')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('button', { name: 'Portfolio on a Page view' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('row').length).toBeGreaterThan(3);
  });

  describe('stage filter (B-15)', () => {
    const copilot = makeProject({ id: 'ai', name: 'Formulation Copilot', stage: 'development', trackType: 'ai-adoption', processVariant: 'rapid' });
    const STAGED = [
      makeProject({ id: 'pl', name: 'Post', stage: 'post-launch' }),
      ...PROJECTS,
      copilot,
      makeProject({ id: 'dc', name: 'Disco', stage: 'discovery' }),
    ];

    it('lists stages in process order, named as the table names them, and keeps the menu open', async () => {
      const user = userEvent.setup();
      useStore.setState({ prismProjects: STAGED });
      render(<PipelinePageContent />);

      await user.click(screen.getAllByRole('button', { name: 'Stage' }).find((b) => b.getAttribute('aria-haspopup') === 'menu')!);
      const items = () => screen.getAllByRole('menuitemcheckbox');
      expect(items().map((i) => i.textContent)).toEqual([
        'Discovery',
        'Scoping',
        'Development',
        'Acquisition and Testing (Stage 2)',
        'Post-Launch',
      ]);

      await user.click(items()[2]!);
      await user.click(items()[0]!);
      expect(screen.getByRole('menu')).toBeInTheDocument();
      expect(items()[2]).toHaveAttribute('aria-checked', 'true');
      expect(items()[0]).toHaveAttribute('aria-checked', 'true');
    });

    it('filters Development apart from a RAPID project in the same stored stage', () => {
      useStore.setState({ prismProjects: STAGED });
      openAt('?stage=development');

      expect(rowNames()).toEqual(['Alpha', 'Beta']);
    });
  });
});
