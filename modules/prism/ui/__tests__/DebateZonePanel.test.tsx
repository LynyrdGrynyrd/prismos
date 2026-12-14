import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import type { JuryCriterionGap } from '@/modules/prism/model/ai-jury';
import { DebateZonePanel } from '../DebateZonePanel';

const GAPS: JuryCriterionGap[] = [
  { criterionId: 'PA', team: 8, consensus: 6.2, gap: 1.8, flagged: true },
  { criterionId: 'MA', team: 6.666666, consensus: 7.166666, gap: -0.5, flagged: false },
];

describe('DebateZonePanel: team vs AI consensus (P-03)', () => {
  it('shows each criterion the team scored against the AI consensus, to 1 decimal, with a signed gap', () => {
    render(<DebateZonePanel gaps={GAPS} />);
    const ma = screen.getByRole('group', { name: 'Market Attractiveness' });
    expect(ma).toHaveTextContent('Team6.7');
    expect(ma).toHaveTextContent('AI consensus7.2');
    expect(ma).toHaveTextContent('Gap -0.5');
    expect(ma).not.toHaveTextContent(/sigma|delta/i);
    expect(screen.queryByRole('group', { name: 'Technical Feasibility' })).not.toBeInTheDocument();
  });

  it('flags a gap of 1.5 or more with an icon and a label', async () => {
    const { container } = render(<DebateZonePanel gaps={GAPS} />);
    const pa = screen.getByRole('group', { name: 'Product Advantage' });
    expect(pa).toHaveTextContent('Gap +1.8');
    expect(within(pa).getByText('High disagreement')).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Market Attractiveness' })).queryByText('High disagreement')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  describe('as a chart (B-17)', () => {
    it('is framed, titled by its finding, and names its group by that title', async () => {
      const { container } = render(<DebateZonePanel gaps={GAPS} />);
      const title = 'Team and AI Differ by Over 1.5 on 1 of 2 Criteria';
      expect(screen.getByRole('figure', { name: title })).toBeInTheDocument();
      expect(screen.getByRole('group', { name: title })).toBeInTheDocument();
      expect(screen.getByText('Criterion score, out of 10')).toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
    });

    it('says when every criterion is within the threshold', () => {
      render(<DebateZonePanel gaps={[GAPS[1]!, { ...GAPS[0]!, gap: 0.4, flagged: false }]} />);
      expect(screen.getByRole('heading', { name: 'Team and AI Within 1.5 Points on All 2 Criteria' })).toBeInTheDocument();
    });

    it('starts gray and colors only the flagged criterion, from the viz tokens, and prints its bars', () => {
      render(<DebateZonePanel gaps={GAPS} />);
      const bars = (name: string) =>
        Array.from(screen.getByRole('group', { name }).querySelectorAll<HTMLElement>('[aria-hidden="true"][style]'));
      for (const bar of bars('Market Attractiveness')) expect(bar.style.background).toBe('var(--viz-context)');
      for (const bar of bars('Product Advantage')) {
        expect(bar.style.background).toBe('var(--viz-emphasis)');
        expect(bar).toHaveClass('[print-color-adjust:exact]');
      }
      expect(bars('Product Advantage')).toHaveLength(2);
      expect(document.body.innerHTML).not.toMatch(/bg-navy-800|bg-warm-amber-500|warm-rose/);
    });

    it('lists its numbers as a table', async () => {
      render(<DebateZonePanel gaps={GAPS} />);
      await userEvent.click(screen.getByRole('button', { name: 'Table' }));
      expect(screen.getByRole('row', { name: /Product Advantage 8\.0 6\.2 \+1\.8/ })).toBeInTheDocument();
    });
  });
});
