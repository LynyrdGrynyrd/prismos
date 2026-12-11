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

  it('shows the no-signup subtext', () => {
    render(<LandingPage frameworkCount={13} />);

    expect(
      screen.getByText(/no signup\. no credit card\. just innovation math\./i),
    ).toBeInTheDocument();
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

  it('renders all four feature cards', () => {
    render(<LandingPage frameworkCount={13} />);

    expect(screen.getByText('PRISM Scoring')).toBeInTheDocument();
    expect(screen.getByText('ECV Calculator')).toBeInTheDocument();
    expect(screen.getByText('Portfolio Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Methodology Hub')).toBeInTheDocument();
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
});
