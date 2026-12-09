import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it, vi } from 'vitest';
import { ScoreButtonGroup } from '../ScoreButtonGroup';

describe('ScoreButtonGroup', () => {
  it('renders 10 score buttons', () => {
    render(<ScoreButtonGroup value={null} onChange={vi.fn()} label="Test score" />);
    const buttons = screen.getAllByRole('radio');
    expect(buttons).toHaveLength(10);
  });

  it('marks the selected button as checked', () => {
    render(<ScoreButtonGroup value={7} onChange={vi.fn()} label="Test score" />);
    const button7 = screen.getByRole('radio', { name: 'Score 7 of 10' });
    expect(button7).toHaveAttribute('aria-checked', 'true');
  });

  it('marks unselected buttons as unchecked', () => {
    render(<ScoreButtonGroup value={7} onChange={vi.fn()} label="Test score" />);
    const button3 = screen.getByRole('radio', { name: 'Score 3 of 10' });
    expect(button3).toHaveAttribute('aria-checked', 'false');
  });

  it('calls onChange with the clicked score', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ScoreButtonGroup value={null} onChange={onChange} label="Test score" />);

    await user.click(screen.getByRole('radio', { name: 'Score 5 of 10' }));
    expect(onChange).toHaveBeenCalledWith(5);
  });

  it('does not call onChange when disabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ScoreButtonGroup value={null} onChange={onChange} label="Test score" disabled />,
    );

    await user.click(screen.getByRole('radio', { name: 'Score 5 of 10' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('has a radiogroup role with accessible label', () => {
    render(<ScoreButtonGroup value={3} onChange={vi.fn()} label="Product Advantage" />);
    const group = screen.getByRole('radiogroup', { name: 'Product Advantage' });
    expect(group).toBeInTheDocument();
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(
      <ScoreButtonGroup value={5} onChange={vi.fn()} label="Accessibility test" />,
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
