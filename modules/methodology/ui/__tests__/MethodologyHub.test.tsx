import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TERMS } from '@/shared/lib/terms';
import { MethodologyHub } from '../MethodologyHub';
import {
  COOPER_FRAMEWORKS,
  COMPLEMENTARY_FRAMEWORKS,
  METHODOLOGY_FRAMEWORKS,
} from '@/modules/methodology/model/methodology-frameworks';

// Mock next/link and next/navigation for test environment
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

vi.mock('next/navigation', () => ({
  usePathname: () => '/methodology',
}));

describe('MethodologyHub', () => {
  it('renders the Cooper Frameworks section heading', () => {
    render(<MethodologyHub />);
    expect(screen.getByText('Cooper Frameworks')).toBeInTheDocument();
  });

  it('renders the Complementary Frameworks section heading', () => {
    render(<MethodologyHub />);
    expect(screen.getByText('Complementary Frameworks')).toBeInTheDocument();
  });

  it('renders all 8 Cooper framework cards', () => {
    render(<MethodologyHub />);
    for (const f of COOPER_FRAMEWORKS) {
      expect(screen.getByRole('heading', { name: f.shortName })).toBeInTheDocument();
    }
  });

  it('renders the complementary framework cards', () => {
    render(<MethodologyHub />);
    for (const f of COMPLEMENTARY_FRAMEWORKS) {
      expect(screen.getByRole('heading', { name: f.shortName })).toBeInTheDocument();
    }
  });

  it('renders all framework cards', () => {
    render(<MethodologyHub />);
    // Each card has a "Learn more" link: the frameworks plus Case Study, Calculators and Launch odds.
    const learnMoreLinks = screen.getAllByText('Learn more');
    expect(learnMoreLinks).toHaveLength(METHODOLOGY_FRAMEWORKS.length + 3);
  });

  it('links to Launch odds as reference data, not as a framework', () => {
    render(<MethodologyHub />);
    const section = screen.getByRole('region', { name: 'Reference Data' });
    expect(within(section).getAllByRole('link')).toHaveLength(1);
    expect(within(section).getByRole('link', { name: /Launch odds/ })).toHaveAttribute('href', '/methodology/launch-odds');
    expect(section).not.toHaveTextContent(/Cooper|Complementary/);
  });

  it('renders links to individual framework pages', () => {
    render(<MethodologyHub />);
    for (const f of METHODOLOGY_FRAMEWORKS) {
      const link = screen.getByRole('heading', { name: f.shortName }).closest('a');
      expect(link).toHaveAttribute('href', `/methodology/${f.id}`);
    }
  });

  it('renders framework count badges', () => {
    render(<MethodologyHub />);
    expect(screen.getByText(String(COOPER_FRAMEWORKS.length))).toBeInTheDocument();
    expect(screen.getByText(String(COMPLEMENTARY_FRAMEWORKS.length))).toBeInTheDocument();
  });
});

describe('MethodologyHub headings', () => {
  it('heads each framework card with an h3 under its section', () => {
    render(<MethodologyHub />);
    for (const f of METHODOLOGY_FRAMEWORKS) {
      expect(screen.getByRole('heading', { level: 3, name: f.shortName })).toBeInTheDocument();
    }
  });
});

describe('MethodologyHub terms', () => {
  it('lists every term the screens define, with its sentence', () => {
    render(<MethodologyHub />);
    const terms = screen.getByRole('region', { name: 'Terms' });
    for (const [term, definition] of Object.entries(TERMS)) {
      expect(within(terms).getByText(definition).previousElementSibling).toHaveTextContent(term);
    }
  });
});
