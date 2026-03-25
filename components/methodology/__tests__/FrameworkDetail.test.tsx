import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FrameworkDetail } from '../FrameworkDetail';
import { METHODOLOGY_FRAMEWORKS } from '@/data/methodology-frameworks';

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
  it.each(METHODOLOGY_FRAMEWORKS.map((f) => [f.id, f]))(
    'renders framework page for %s',
    (_id, framework) => {
      render(<FrameworkDetail framework={framework} />);

      // Name is visible
      expect(screen.getByText(framework.name)).toBeInTheDocument();

      // Theory content is rendered (check first paragraph)
      const firstParagraph = framework.theory.split('\n\n')[0];
      // Use a substring match since theory can be long
      expect(
        screen.getByText((_content, element) => {
          return element?.tagName === 'P' && (element.textContent ?? '').includes(firstParagraph.slice(0, 50));
        }),
      ).toBeInTheDocument();

      // Formula is rendered
      expect(screen.getByText(/Formula/)).toBeInTheDocument();

      // Citation is rendered
      expect(screen.getByText(framework.citation)).toBeInTheDocument();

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
