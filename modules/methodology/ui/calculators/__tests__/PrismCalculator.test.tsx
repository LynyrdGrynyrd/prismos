import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { DEFAULT_PS_MODEL, PS_DISCLAIMER, PS_PRISM_LABEL, calculatePs, formatPs } from '@/modules/prism/model';
import { getPsTone } from '@/modules/prism/ui/PsDisplay';
import { PrismCalculator } from '../PrismCalculator';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

describe('PrismCalculator (P-11)', () => {
  it('starts every sub-factor at 5: total 50.0, with the named Ps, its band and the disclaimer', () => {
    render(<PrismCalculator />);
    expect(screen.getByText('Total PRISM Score: 50.0 / 100')).toBeInTheDocument();
    const expected = calculatePs(50, DEFAULT_PS_MODEL);
    const ps = screen.getByText(`${PS_PRISM_LABEL}: ${formatPs(expected)}`);
    // The band is a word beside an icon, never color alone, read on the whole percent shown.
    expect(ps.parentElement!.querySelector('svg')).not.toBeNull();
    expect(ps.nextElementSibling).toHaveTextContent(getPsTone(Math.round(expected)).label);
    expect(screen.getByText(PS_DISCLAIMER)).toBeInTheDocument();
  });

  it('scores with the shared score buttons and recomputes through the PRISM model', async () => {
    const user = userEvent.setup();
    render(<PrismCalculator />);
    await user.click(screen.getByRole('button', { name: /Product Advantage/ }));
    const row = screen.getByRole('toolbar', { name: 'Unique features or functionality score' });
    expect(within(row).getAllByRole('button')).toHaveLength(10);
    expect(within(row).getByRole('button', { name: 'Score 5 of 10' })).toHaveAttribute('aria-pressed', 'true');

    // PA1 carries 4.0 of PA's 10 sub-weight and PA 2.8 of the total: 5 -> 10 adds 5.6.
    await user.click(within(row).getByRole('button', { name: 'Score 10 of 10' }));
    expect(screen.getByText('Total PRISM Score: 55.6 / 100')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Product Advantage/ })).toHaveTextContent('Score: 7.00');
  });

  it('has no axe violations with a criterion open', async () => {
    const user = userEvent.setup();
    const { container } = render(<PrismCalculator />);
    await user.click(screen.getByRole('button', { name: /Market Attractiveness/ }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('copies every score with the named Ps and its disclaimer, and says so', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<PrismCalculator />);
    await user.click(screen.getByRole('button', { name: 'Copy All Scores' }));
    const text = writeText.mock.calls[0]![0] as string;
    expect(text).toContain('Total PRISM Score: 50.0 / 100');
    expect(text).toContain(`${PS_PRISM_LABEL}: `);
    expect(text.trimEnd().endsWith(PS_DISCLAIMER)).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Scores copied.');
  });
});
