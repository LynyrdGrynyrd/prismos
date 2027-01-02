import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { TERMS } from '@/shared/lib/terms';
import { LandingPage } from '../LandingPage';

/** Everything above the methods section, where a first-time visitor decides. */
const hero = () => screen.getByRole('region', { name: 'Decide which new products to fund' });

describe('LandingPage', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('says what a gate team can do, in words that need no method', () => {
    render(<LandingPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Decide which new products to fund' })).toBeInTheDocument();
    expect(within(hero()).getAllByRole('listitem')).toHaveLength(3);
    expect(hero().textContent).not.toMatch(/PRISM\b|ECV|Cooper|MIT|portfolio management/);
  });

  it('says it is free, needs no account and keeps data in the browser', () => {
    render(<LandingPage />);
    expect(within(hero()).getByText('Free. No account. Your data stays in this browser.')).toBeInTheDocument();
  });

  it('has one dashboard link for both new and returning visitors, with samples only promised on first visit', () => {
    const { container } = render(<LandingPage />);
    // The one button can grow when its label wraps at larger text sizes.
    const buttons = [...container.querySelectorAll('a, button')].filter((el) => /\bh-(9|10|11)\b/.test(el.className));
    expect(buttons.map((el) => [el.textContent, el.getAttribute('href')])).toEqual([['Open the dashboard', '/dashboard']]);
    expect(hero()).toHaveTextContent('Your first visit opens a sample portfolio.');
  });

  it('shows one real picture of the product, with its size so nothing moves as it loads', () => {
    render(<LandingPage />);
    const picture = screen.getByRole('img', { name: /dashboard/ });
    const bytes = readFileSync(join(__dirname, '..', '..', '..', '..', 'public', picture.getAttribute('src')!));
    // A WebP canvas holds its width and height minus one, 24 bits each, or 14 bits in a plain VP8 file.
    const size = bytes.toString('latin1', 12, 16) === 'VP8X'
      ? [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]
      : [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
    expect(size.map(String)).toEqual([picture.getAttribute('width'), picture.getAttribute('height')]);
    expect(bytes.length).toBeLessThan(100_000);
  });

  it("names Cooper's methods once, below, each with its sentence and the case study", () => {
    render(<LandingPage />);
    const methods = screen.getByRole('region', { name: 'Methods' });
    for (const term of ['PRISM', 'ECV', 'PI'] as const) {
      expect(within(methods).getByText(TERMS[term]).previousElementSibling).toHaveTextContent(term);
    }
    expect(within(methods).getByRole('link', { name: 'Case Study' })).toHaveAttribute('href', '/case-study');
  });

  it('keeps the trademark notice and the non-affiliation line', () => {
    render(<LandingPage />);
    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveTextContent('Pippin is not affiliated with, endorsed by, or connected to Dr. Robert G. Cooper, Stage-Gate International, or ITONICS.');
    expect(footer).toHaveTextContent('Stage-Gate® is a registered trademark of Stage-Gate International.');
    expect(within(footer).getByRole('link', { name: 'Source code (MIT License)' })).toHaveAttribute(
      'href',
      'https://github.com/LynyrdGrynyrd/pippin',
    );
  });

  it('promises no browser-only data on a team server', () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    render(<LandingPage />);
    expect(hero().textContent).not.toMatch(/No account|stays in this browser|sample/);
    expect(within(hero()).getByRole('link', { name: 'Open the dashboard' })).toHaveAttribute('href', '/dashboard');
  });

  it('sends no JavaScript of its own: it is a server component', () => {
    const source = readFileSync(join(__dirname, '..', 'LandingPage.tsx'), 'utf8');
    expect(source).not.toMatch(/['"]use client['"]/);
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<LandingPage />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
