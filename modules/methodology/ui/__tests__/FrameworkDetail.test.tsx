import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FrameworkDetail } from '../FrameworkDetail';
import { METHODOLOGY_FRAMEWORKS } from '@/modules/methodology/model/methodology-frameworks';

vi.mock('katex', () => ({
  default: {
    renderToString: (latex: string) => `<span data-testid="katex">${latex}</span>`,
  },
}));

vi.mock('katex/dist/katex.min.css', () => ({}));

describe('PRISM theory (U-15)', () => {
  it('gives the 1-10 range the scoring buttons use', () => {
    const theory = METHODOLOGY_FRAMEWORKS.find((f) => f.id === 'prism')?.theory ?? '';
    expect(theory).not.toMatch(/0-10\b/);
    expect(theory).toMatch(/1-10/);
  });
});

vi.mock('@/shared/components/MathDisplay', () => ({
  MathDisplay: ({ latex }: { latex: string }) => <span data-testid="math-display">{latex}</span>,
}));

vi.mock('../calculators/CalculatorSection', () => ({
  CalculatorSection: () => <div data-testid="calculator-section" />,
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    className?: string;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('FrameworkDetail', () => {
  it('lists Conditional Go among the gate decisions (G-10)', () => {
    const gates = METHODOLOGY_FRAMEWORKS.find((f) => f.id === 'gates-with-teeth')!;
    render(<FrameworkDetail framework={gates} />);
    expect(screen.getAllByText(/Conditional Go/).length).toBeGreaterThan(0);
  });

  it.each(METHODOLOGY_FRAMEWORKS.map((f) => [f.id, f]))(
    'renders framework page for %s',
    (_id, framework) => {
      render(<FrameworkDetail framework={framework} />);

      // Name is visible
      expect(screen.getByText(framework.name)).toBeInTheDocument();

      // Theory content is rendered (check first paragraph)
      const firstParagraph = framework.theory.split('\n\n')[0]!;
      // Use a substring match since theory can be long
      const matchingParagraphs = screen.getAllByText((_content, element) => {
        return element?.tagName === 'P' && (element.textContent ?? '').includes(firstParagraph.slice(0, 50));
      });
      expect(matchingParagraphs.length).toBeGreaterThan(0);

      // Formula is rendered
      expect(screen.getAllByText(/Formula/).length).toBeGreaterThan(0);

      // References section is rendered with at least one citation
      expect(screen.getByText(/References/)).toBeInTheDocument();
      expect(screen.getByText(framework.citations[0]!.text)).toBeInTheDocument();

      // "Try it" button links correctly
      const tryButton = screen.getByText(framework.tryItLabel);
      const link = tryButton.closest('a');
      expect(link).toHaveAttribute('href', framework.tryItHref);

      // Back link exists
      expect(
        screen.getByText('Back to Methodology Hub'),
      ).toBeInTheDocument();
    },
  );
});

describe('FrameworkDetail copy (U-23)', () => {
  it.each(METHODOLOGY_FRAMEWORKS.map((f) => [f.id, f] as const))(
    '%s says the theory\'s first sentence once, with no Key insight repeat',
    (_id, framework) => {
      const { container } = render(<FrameworkDetail framework={framework} />);
      const firstSentence = framework.theory.split(/\.\s/)[0]!;
      expect(screen.queryByText(/Key insight/)).not.toBeInTheDocument();
      expect(container.textContent!.split(firstSentence)).toHaveLength(2);
    },
  );
});

describe('FrameworkDetail headings (C-16)', () => {
  it('heads the formula section with an h2, as the other sections', () => {
    render(<FrameworkDetail framework={METHODOLOGY_FRAMEWORKS[0]!} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Formula / Key Relationships' })).toBeInTheDocument();
  });
});

describe('FrameworkDetail variables table (C-22)', () => {
  it('scrolls in a named region the keyboard can reach', () => {
    const framework = METHODOLOGY_FRAMEWORKS.find((f) => f.id === 'strategic-buckets')!;
    render(<FrameworkDetail framework={framework} />);
    const region = screen.getByRole('region', { name: 'Variables' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toHaveClass('overflow-x-auto', 'focus-visible:ring-2');
    expect(region.querySelector('table')).not.toBeNull();
  });
});

describe('FrameworkDetail references (C-21)', () => {
  it('wraps a long reference URL inside the page', () => {
    const framework = METHODOLOGY_FRAMEWORKS.find((f) => f.id === 'design-thinking')!;
    render(<FrameworkDetail framework={framework} />);
    const link = screen.getByRole('link', { name: /^https:\/\/ssir\.org/ });
    expect(link.parentElement).toHaveClass('min-w-0', '[overflow-wrap:anywhere]');
  });
});

describe('FrameworkDetail theory (C-25)', () => {
  it('spaces the Why It Matters paragraphs apart', () => {
    const framework = METHODOLOGY_FRAMEWORKS.find((f) => f.id === 'prism')!;
    render(<FrameworkDetail framework={framework} />);
    const paragraphs = screen.getByRole('heading', { name: 'Why It Matters' }).closest('section')!.querySelectorAll('p');
    expect(paragraphs.length).toBeGreaterThan(1);
    const column = paragraphs[0]!.parentElement!;
    expect(column).toHaveClass('flex', 'flex-col', 'gap-3');
    expect(column.className).not.toMatch(/\bprose\b/);
  });
});

describe('FrameworkDetail print (C-31)', () => {
  it('keeps the back link and the call to action off the printed page', () => {
    const framework = METHODOLOGY_FRAMEWORKS.find((f) => f.id === 'prism')!;
    render(<FrameworkDetail framework={framework} />);
    expect(screen.getByRole('link', { name: 'Back to Methodology Hub' })).toHaveClass('print:hidden');
    expect(screen.getByRole('link', { name: framework.tryItLabel }).closest('.print\\:hidden')).not.toBeNull();
  });
});

// Theory paragraphs open with a bold lead-in written as **text**: the page showed the asterisks.
describe('FrameworkDetail theory lead-ins', () => {
  it('shows a lead-in as bold text', () => {
    render(<FrameworkDetail framework={METHODOLOGY_FRAMEWORKS.find((f) => f.id === 'success-probabilities')!} />);
    expect(screen.getByText('Pc, the probability of commercial success given technical success (Table 1).').tagName).toBe('STRONG');
  });

  it.each(METHODOLOGY_FRAMEWORKS.map((f) => [f.id, f] as const))('%s shows no literal asterisks', (_id, framework) => {
    const { container } = render(<FrameworkDetail framework={framework} />);
    expect(container.textContent).not.toContain('**');
  });
});
