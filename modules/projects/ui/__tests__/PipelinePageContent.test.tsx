import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { PipelinePageContent } from '../PipelinePageContent';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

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
    router.replace.mockReset();
    window.history.replaceState(null, '', '/pipeline');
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
    render(<PipelinePageContent initialStage="development" initialType="incremental" />);

    expect(rowNames()).toEqual([expect.stringContaining('Alpha')]);
  });

  it('leaves an AI-adoption project out of an innovation-type filter (S-12)', () => {
    const copilot = { ...PROJECTS[0]!, id: 'ai', name: 'Formulation Copilot', trackType: 'ai-adoption' as const, processVariant: 'rapid' as const };
    useStore.setState({ prismProjects: [...PROJECTS, copilot] });
    render(<PipelinePageContent initialType="incremental" />);

    expect(rowNames()).toEqual([expect.stringContaining('Alpha'), expect.stringContaining('Gamma')]);
  });

  it('filters by status', () => {
    useStore.setState({ prismProjects: [...PROJECTS, makeProject({ id: 'k', name: 'Killed One', status: 'killed' })] });
    render(<PipelinePageContent initialStatuses={['killed']} />);

    expect(rowNames()).toEqual([expect.stringContaining('Killed One')]);
  });

  it('filters by search query', async () => {
    useStore.setState({ prismProjects: PROJECTS });
    render(<PipelinePageContent />);

    await userEvent.type(screen.getByPlaceholderText('Search projects...'), 'alp');

    expect(rowNames()).toEqual([expect.stringContaining('Alpha')]);
  });

  it('offers Clear filters when the filters leave no project (U-12)', async () => {
    useStore.setState({ prismProjects: PROJECTS });
    render(<PipelinePageContent initialStage="launch" />);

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

  it("drops a chart link's query when Clear filters is pressed", async () => {
    useStore.setState({ prismProjects: PROJECTS });
    window.history.replaceState(null, '', '/pipeline?stage=launch');
    render(<PipelinePageContent initialStage="launch" />);

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(router.replace).toHaveBeenCalledWith('/pipeline', { scroll: false });
  });

  it('leaves the URL alone when Clear filters has no query to drop', async () => {
    useStore.setState({ prismProjects: PROJECTS });
    render(<PipelinePageContent initialStage="launch" />);

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('re-seeds the filters from a new link and keeps the Page view', async () => {
    useStore.setState({ prismProjects: PROJECTS });
    const { rerender } = render(<PipelinePageContent initialStage="scoping" />);
    await userEvent.click(screen.getByRole('button', { name: 'Portfolio on a Page view' }));

    rerender(<PipelinePageContent initialStage="development" />);
    const pageView = screen.getByRole('button', { name: 'Portfolio on a Page view' });
    expect(pageView).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Grid view' }));
    expect(rowNames()).toEqual([expect.stringContaining('Alpha'), expect.stringContaining('Beta')]);

    rerender(<PipelinePageContent />);
    expect(rowNames()).toHaveLength(3);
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
      render(<PipelinePageContent initialStage="development" />);

      expect(rowNames()).toEqual([expect.stringContaining('Alpha'), expect.stringContaining('Beta')]);
    });
  });
});
