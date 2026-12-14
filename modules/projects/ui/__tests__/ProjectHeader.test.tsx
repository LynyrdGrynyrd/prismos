import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it } from 'vitest';
import { ProjectHeader } from '../ProjectHeader';
import { ProjectNotFound } from '../ProjectNotFound';

const PROJECT = { id: 'proj-1', name: 'Clear Barrier Film', trackType: 'commercial' } as const;

describe('ProjectHeader', () => {
  it('names the project and links back to the pipeline', () => {
    render(<ProjectHeader project={PROJECT} current="overview" />);

    expect(screen.getByRole('heading', { level: 1, name: 'Clear Barrier Film' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pipeline' })).toHaveAttribute('href', '/pipeline');
  });

  it.each([
    ['overview', 'Overview'],
    ['prism', 'PRISM'],
    ['financials', 'Financials'],
    ['one-pager', 'One-pager'],
  ] as const)('links the four pages and marks %s as current', (current, label) => {
    render(<ProjectHeader project={PROJECT} current={current} />);
    const links = within(screen.getByRole('navigation', { name: 'Project' })).getAllByRole('link');

    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Overview', '/pipeline/proj-1'],
      ['PRISM', '/pipeline/proj-1/prism'],
      ['Financials', '/pipeline/proj-1/financials'],
      ['One-pager', '/pipeline/proj-1/one-pager'],
    ]);
    expect(links.filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent)).toEqual([label]);
  });

  it('puts the page actions after the links, and has no axe violations', async () => {
    const { container } = render(
      <ProjectHeader project={PROJECT} current="one-pager" actions={<button type="button">Print</button>} />,
    );
    const nav = screen.getByRole('navigation', { name: 'Project' });
    const print = screen.getByRole('button', { name: 'Print' });

    expect(nav.compareDocumentPosition(print) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('names the scoring page SPARK for an AI-adoption project (S-11)', () => {
    render(<ProjectHeader project={{ ...PROJECT, trackType: 'ai-adoption' }} current="prism" />);
    const nav = screen.getByRole('navigation', { name: 'Project' });
    expect(within(nav).getByRole('link', { name: 'SPARK' })).toHaveAttribute('href', '/pipeline/proj-1/prism');
    expect(within(nav).queryByRole('link', { name: 'PRISM' })).toBeNull();
  });

  it.each([
    ['overview', 'Clear Barrier Film | PrismOS'],
    ['prism', 'Clear Barrier Film · PRISM | PrismOS'],
    ['financials', 'Clear Barrier Film · Financials | PrismOS'],
    ['one-pager', 'Clear Barrier Film · One-pager | PrismOS'],
  ] as const)('names the project in the tab title on %s (B-27)', (current, title) => {
    render(<ProjectHeader project={PROJECT} current={current} />);
    expect(document.title).toBe(title);
  });

  it('names SPARK in the tab title of an AI tool (B-27)', () => {
    render(<ProjectHeader project={{ ...PROJECT, trackType: 'ai-adoption' }} current="prism" />);
    expect(document.title).toBe('Clear Barrier Film · SPARK | PrismOS');
  });

  it('titles a missing project as not found (B-27)', () => {
    render(<ProjectNotFound />);
    expect(document.title).toBe('Project not found | PrismOS');
  });
});
