import { render, screen, within } from '@testing-library/react';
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
});
