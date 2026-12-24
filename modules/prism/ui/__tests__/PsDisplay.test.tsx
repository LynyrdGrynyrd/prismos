import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { PsDisplay } from '../PsDisplay';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';

function makeCalcs(ps: number) {
  return {
    mainScores: Object.fromEntries(PRISM_CRITERIA.map((c) => [c.id, 0])),
    scoredCriteria: 7,
    totalScore: 0,
    ps,
    psModel: 'lookup' as const,
  };
}

describe('PsDisplay', () => {
  it('shows a dash, no percentage and no tone until all 7 criteria are scored', async () => {
    const { container } = render(
      <PsDisplay calculations={{ mainScores: { PA: 9 }, scoredCriteria: 1, totalScore: null, ps: null, psModel: 'lookup' }} />,
    );

    expect(screen.getByText('—')).toBeInTheDocument();
    expect(container.textContent).not.toContain('%');
    expect(screen.queryByText(/^(High|Moderate|Low)$/)).not.toBeInTheDocument();
    expect(screen.getByTestId('ps-disclaimer')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('names the PRISM estimate and shows the exact disclaimer', async () => {
    const { container } = render(<PsDisplay calculations={makeCalcs(50)} />);

    expect(screen.getByText('Ps (PRISM estimate)')).toBeInTheDocument();
    expect(screen.getByText('Ps approximation from examples Cooper published (2025), never checked against outcomes. The exact algorithm was not disclosed.')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders model indicator as "Lookup table model"', () => {
    render(<PsDisplay calculations={makeCalcs(50)} />);
    expect(screen.getByText('Lookup table model')).toBeInTheDocument();
  });

  it('renders the Ps as a whole percent, as every screen does (U-38)', () => {
    render(<PsDisplay calculations={makeCalcs(68.5)} />);
    expect(screen.getByText('69%')).toBeInTheDocument();
  });

  it('bands the Ps as shown: 59.6 reads 60% and High, 39.6 reads 40% and Moderate', () => {
    const { unmount } = render(<PsDisplay calculations={makeCalcs(59.6)} />);
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    unmount();
    render(<PsDisplay calculations={makeCalcs(39.6)} />);
    expect(screen.getByText('40%')).toBeInTheDocument();
    expect(screen.getByText('Moderate')).toBeInTheDocument();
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
