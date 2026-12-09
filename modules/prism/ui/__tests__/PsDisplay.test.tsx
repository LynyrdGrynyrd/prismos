import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PsDisplay } from '../PsDisplay';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';

function makeCalcs(ps: number) {
  return {
    mainScores: Object.fromEntries(PRISM_CRITERIA.map((c) => [c.id, 0])),
    totalScore: 0,
    ps,
    psModel: 'lookup' as const,
  };
}

describe('PsDisplay', () => {
  it('renders the Ps disclaimer text', () => {
    render(<PsDisplay calculations={makeCalcs(50)} />);

    expect(
      screen.getByText(/Estimated Ps — conversion algorithm approximated from published validation data/),
    ).toBeInTheDocument();
  });

  it('renders model indicator as "Lookup table model"', () => {
    render(<PsDisplay calculations={makeCalcs(50)} />);
    expect(screen.getByText('Lookup table model')).toBeInTheDocument();
  });

  it('renders the Ps percentage value', () => {
    render(<PsDisplay calculations={makeCalcs(68.5)} />);
    expect(screen.getByText('68.5%')).toBeInTheDocument();
  });

  it('shows green tone for Ps >= 60', () => {
    render(<PsDisplay calculations={makeCalcs(75)} />);
    expect(screen.getByText('High')).toBeInTheDocument();
  });

  it('shows amber tone for Ps 40-60', () => {
    render(<PsDisplay calculations={makeCalcs(50)} />);
    expect(screen.getByText('Moderate')).toBeInTheDocument();
  });

  it('shows red tone for Ps < 40', () => {
    render(<PsDisplay calculations={makeCalcs(20)} />);
    expect(screen.getByText('Low')).toBeInTheDocument();
  });

  it('has icon + color encoding (not color alone)', () => {
    const { container } = render(<PsDisplay calculations={makeCalcs(75)} />);

    // Icon should exist (SVG element within the tone indicator)
    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThan(0);
  });
});
