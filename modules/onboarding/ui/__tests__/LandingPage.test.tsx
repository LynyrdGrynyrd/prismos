import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LandingPage } from '../LandingPage';

// Mock next/navigation (required by any component using Link)
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('LandingPage', () => {
  it('renders the hero section with product name and value prop', () => {
    render(<LandingPage frameworkCount={13} />);

    expect(screen.getByRole('heading', { level: 1, name: /prismos/i })).toBeInTheDocument();
    expect(screen.getByText(/open-source innovation portfolio management/i)).toBeInTheDocument();
  });

  it('displays Cooper attribution in the hero area', () => {
    render(<LandingPage frameworkCount={13} />);

    expect(
      screen.getByText(/built on dr\. robert g\. cooper/i),
    ).toBeInTheDocument();
  });

  it('shows the framework count it is given (U-15)', () => {
    render(<LandingPage frameworkCount={13} />);
    expect(screen.getByText('Interactive reference for 13 innovation frameworks')).toBeInTheDocument();
  });

  it('has no tagline under the hero (C-27)', () => {
    render(<LandingPage frameworkCount={13} />);

    expect(screen.queryByText(/no signup/i)).not.toBeInTheDocument();
  });

  it('has Launch App CTA linking to /dashboard', () => {
    render(<LandingPage frameworkCount={13} />);

    const launchLinks = screen.getAllByRole('link', { name: /launch app/i });
    expect(launchLinks.length).toBeGreaterThanOrEqual(1);
    // The hero CTA should link to /dashboard
    const heroCta = launchLinks.find(
      (link) => link.getAttribute('href') === '/dashboard',
    );
    expect(heroCta).toBeDefined();
  });

  it('links the hero to the case study (U-33)', () => {
    render(<LandingPage frameworkCount={13} />);
    expect(screen.getByRole('link', { name: 'Case Study' })).toHaveAttribute('href', '/case-study');
  });

  it('has View on GitHub CTA linking to the repository', () => {
    render(<LandingPage frameworkCount={13} />);

    const githubLink = screen.getByRole('link', { name: /view on github/i });
    expect(githubLink).toHaveAttribute(
      'href',
      'https://github.com/LynyrdGrynyrd/prismos',
    );
  });

  it('renders all four feature cards, each headed by an h2 (C-16)', () => {
    render(<LandingPage frameworkCount={13} />);

    for (const name of ['PRISM Scoring', 'ECV Calculator', 'Portfolio Dashboard', 'Methodology Hub']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
  });

  it('includes the Cooper citation and Stage-Gate trademark notice', () => {
    render(<LandingPage frameworkCount={13} />);

    expect(
      screen.getByText(/based on the published research of dr\. robert g\. cooper/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/stage-gate.*is a registered trademark/i),
    ).toBeInTheDocument();
  });

  it('displays MIT license badge', () => {
    render(<LandingPage frameworkCount={13} />);

    expect(screen.getByText('MIT License')).toBeInTheDocument();
  });

  it('counts the ECV formulas right, and does not lift the feature cards as if they were links (C-28)', () => {
    render(<LandingPage frameworkCount={13} />);

    expect(screen.getByText('Gate-specific Expected Commercial Value, a formula for each of Gates 2-5')).toBeInTheDocument();
    expect(screen.queryByText(/5 formula variants/)).not.toBeInTheDocument();
    for (const name of ['PRISM Scoring', 'ECV Calculator', 'Portfolio Dashboard', 'Methodology Hub']) {
      const card = screen.getByRole('heading', { level: 2, name }).closest('.rounded-lg');
      expect(card?.className).not.toMatch(/hover:/);
    }
  });

  it('keeps its sticky header below the skip link, which is z-50 (C-20)', () => {
    const { container } = render(<LandingPage frameworkCount={13} />);
    const header = container.querySelector('header');
    expect(header).toHaveClass('sticky', 'z-40');
    expect(header).not.toHaveClass('z-50');
  });

  // UX review 2026-12-15: the landing page named ECV but never said what Ps and PI are.
  it('says what Ps and PI are in its feature lines', () => {
    render(<LandingPage frameworkCount={13} />);
    expect(screen.getByText(/probability of success \(Ps\)/)).toBeInTheDocument();
    expect(screen.getByText(/productivity index \(PI\)/)).toBeInTheDocument();
  });
});
