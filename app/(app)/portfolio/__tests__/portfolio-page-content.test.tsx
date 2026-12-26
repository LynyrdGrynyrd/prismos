import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MATERIALS_SET } from '@/composition/demo/materials-set';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';

// The charts that load later draw nothing here; each has its own tests.
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('@/modules/gates/ui/ValueRealizationDashboard', () => ({ ValueRealizationDashboard: () => null }));
vi.mock('@/modules/strategy/ui/OkrCoverage', () => ({ OkrCoverage: () => null }));

import { PortfolioPageContent } from '../portfolio-page-content';

/** The page's questions in order, each with the cards that answer it. */
const ANSWERS = {
  'What to Decide': ['Portfolio Map', 'Newness / Risk Matrix', 'Risk Heat Map', 'Innovation Mix'],
  'Where the Money Goes': ['Strategic Buckets', 'End Markets'],
  'How We Are Doing': ['Stage Funnel', 'OKR Coverage', 'Product Roadmap Timeline'],
};

describe('PortfolioPageContent', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [], prismIdeas: [], gateReviews: [], isGateReviewsHydrated: true });
  });

  it('answers in order what to decide, where the money goes and how we are doing, keeping each card whole when printed', () => {
    render(<PortfolioPageContent />);
    const titles = Object.entries(ANSWERS).flatMap(([question, cards]) => [question, ...cards]);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([...titles, 'Track Record']);
    for (const title of Object.values(ANSWERS).flat()) {
      expect(screen.getByRole('heading', { level: 2, name: title }).parentElement, title).toHaveClass('break-inside-avoid');
    }
  });

  it('puts the stages beside their estimates after the track record, on the whole portfolio', async () => {
    const user = userEvent.setup();
    const { projects, gateReviews } = MATERIALS_SET;
    useStore.setState({ isHydrated: true, isPostLaunchReviewsHydrated: true, postLaunchReviews: [], prismProjects: projects, gateReviews });
    render(<PortfolioPageContent />);
    expect(screen.getAllByRole('heading', { level: 2 }).slice(-2).map((h) => h.textContent)).toEqual(['Track Record', 'Estimates and Outcomes']);
    const record = screen.getByRole('region', { name: 'Estimates and Outcomes' }).textContent;
    await user.click(within(screen.getByRole('group', { name: 'Filter by innovation type' })).getByRole('button', { name: 'Incremental' }));
    expect(screen.getByRole('region', { name: 'Estimates and Outcomes' })).toHaveTextContent(record!);
  });

  it('links each question at the top to its section', () => {
    render(<PortfolioPageContent />);
    const links = within(screen.getByRole('navigation', { name: 'On this page' })).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(Object.keys(ANSWERS));
    for (const link of links) {
      expect(document.querySelector(link.getAttribute('href')!)).toBe(screen.getByRole('region', { name: link.textContent! }));
    }
  });

  it('scrolls a link to a section into view once the page has drawn it', () => {
    const scrolled: string[] = [];
    const { scrollIntoView } = Element.prototype;
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.id);
    };
    window.location.hash = '#money';
    try {
      render(<PortfolioPageContent />);
      expect(scrolled).toEqual(['money']);
    } finally {
      window.location.hash = '';
      Element.prototype.scrollIntoView = scrollIntoView;
    }
  });

  it('counts every type in the mix, a radical project with no bucket too', () => {
    const types = ['incremental', 'incremental', 'adjacent', 'adjacent', 'adjacent', 'adjacent', 'transformational', 'radical'] as const;
    useStore.setState({ prismProjects: types.map((innovationType, i) => makeProject({ id: `p${i}`, innovationType })) });
    render(<PortfolioPageContent />);
    const mix = within(screen.getByRole('list', { name: 'Adjacent Leads: 4 of 8 Projects' })).getAllByRole('listitem');
    expect(mix.map((row) => row.textContent)).toEqual(['Incremental2', 'Adjacent4', 'Transformational1', 'Radical1']);
  });

  it('filters the spread by type, and never offers the hidden type of an AI-adoption project', async () => {
    const user = userEvent.setup();
    const tool = { ...makeProject({ id: 'ai', innovationType: 'radical' }), trackType: 'ai-adoption' as const, processVariant: 'rapid' as const };
    useStore.setState({ prismProjects: [makeProject({ id: 'a', innovationType: 'incremental' }), makeProject({ id: 'b', innovationType: 'adjacent' }), tool] });
    render(<PortfolioPageContent />);
    const chips = within(screen.getByRole('group', { name: 'Filter by innovation type' }));
    expect(chips.getAllByRole('button').map((chip) => chip.textContent)).toEqual(['All', 'Incremental', 'Adjacent']);

    expect(screen.getByRole('figure', { name: /^2 Open, / })).toBeInTheDocument();
    await user.click(chips.getByRole('button', { name: 'Incremental' }));
    const funnel = screen.getByRole('figure', { name: /^1 Open, in / });
    expect(funnel).not.toHaveTextContent('AI-adoption');
    expect(screen.getByRole('heading', { name: 'The One Project Is Incremental' })).toBeInTheDocument();
    // Every chart the chip narrows says so, since the chips can be out of view and never print.
    const cardsWith = (text: string) => screen.getAllByText(text).map((note) => note.parentElement!.querySelector('h2')!.textContent);
    expect(cardsWith('Incremental projects only')).toEqual([
      'Portfolio Map', 'Newness / Risk Matrix', 'Risk Heat Map', 'Innovation Mix', 'End Markets', 'Stage Funnel', 'Product Roadmap Timeline',
    ]);
    // The tiles stay on the whole portfolio.
    expect(screen.getByText(/of 3 open projects have an ECV$/)).toBeInTheDocument();
  });
});
