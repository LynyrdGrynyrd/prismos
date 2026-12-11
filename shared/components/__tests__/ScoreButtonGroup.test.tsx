import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it, vi } from 'vitest';
import { ScoreButtonGroup } from '../ScoreButtonGroup';

const score = (n: number) => screen.getByRole('button', { name: `Score ${n} of 10` });

describe('ScoreButtonGroup', () => {
  it('renders 10 score buttons', () => {
    render(<ScoreButtonGroup value={null} onChange={vi.fn()} label="Test score" />);
    expect(screen.getAllByRole('button')).toHaveLength(10);
  });

  it('marks the selected button as pressed and the others not', () => {
    render(<ScoreButtonGroup value={7} onChange={vi.fn()} label="Test score" />);
    expect(score(7)).toHaveAttribute('aria-pressed', 'true');
    expect(score(3)).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls onChange with the clicked score', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ScoreButtonGroup value={null} onChange={onChange} label="Test score" />);

    await user.click(score(5));
    expect(onChange).toHaveBeenCalledWith(5);
  });

  it('does not call onChange when disabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ScoreButtonGroup value={null} onChange={onChange} label="Test score" disabled />);

    await user.click(score(5));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is a named toolbar with one tab stop, on the score or else on 1 (P-10)', () => {
    const { rerender } = render(<ScoreButtonGroup value={3} onChange={vi.fn()} label="Product Advantage" />);
    expect(screen.getByRole('toolbar', { name: 'Product Advantage' })).toBeInTheDocument();
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toEqual([score(3)]);

    rerender(<ScoreButtonGroup value={null} onChange={vi.fn()} label="Product Advantage" />);
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toEqual([score(1)]);
  });

  it('moves focus with the arrows, Home and End, without scoring (P-10)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ScoreButtonGroup value={3} onChange={onChange} label="Test score" />);

    await user.tab();
    expect(score(3)).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(score(4)).toHaveFocus();
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(score(2)).toHaveFocus();
    await user.keyboard('{Home}{ArrowLeft}');
    expect(score(10)).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(score(1)).toHaveFocus();
    await user.keyboard('{End}');
    expect(score(10)).toHaveFocus();

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toEqual([score(10)]);
  });

  it('sets the focused score with Enter or Space (P-10)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ScoreButtonGroup value={3} onChange={onChange} label="Test score" />);

    await user.tab();
    await user.keyboard('{ArrowRight}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(4);
    await user.keyboard('{ArrowRight} ');
    expect(onChange).toHaveBeenLastCalledWith(5);
  });

  it('sets a score from a digit, and 10 from 0 (P-10)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ScoreButtonGroup value={null} onChange={onChange} label="Test score" />);

    await user.tab();
    await user.keyboard('7');
    expect(onChange).toHaveBeenLastCalledWith(7);
    expect(score(7)).toHaveFocus();
    await user.keyboard('0');
    expect(onChange).toHaveBeenLastCalledWith(10);
    expect(score(10)).toHaveFocus();
  });

  it('leaves browser shortcuts alone: a digit or an arrow with Ctrl, Alt or Meta does nothing (P-10)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ScoreButtonGroup value={3} onChange={onChange} label="Test score" />);

    await user.tab();
    await user.keyboard('{Control>}2{/Control}{Alt>}{ArrowLeft}{/Alt}{Meta>}5{/Meta}');

    expect(onChange).not.toHaveBeenCalled();
    expect(score(3)).toHaveFocus();
  });

  it('puts the tab stop back on the score once focus leaves the group (P-10)', async () => {
    const user = userEvent.setup();
    const group = (value: number) => (
      <>
        <ScoreButtonGroup value={value} onChange={vi.fn()} label="Test score" />
        <button type="button">After</button>
      </>
    );
    const { rerender } = render(group(3));

    await user.tab();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    rerender(group(7));

    expect(screen.getAllByRole('button', { name: /^Score/ }).filter((b) => b.tabIndex === 0)).toEqual([score(7)]);
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(<ScoreButtonGroup value={5} onChange={vi.fn()} label="Accessibility test" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('ScoreButtonGroup with min 0 (S-10)', () => {
  it('renders 11 buttons, 0 to 10', () => {
    render(<ScoreButtonGroup value={null} onChange={vi.fn()} label="Test score" min={0} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(11);
    expect(buttons[0]).toHaveAccessibleName('Score 0 of 10');
    expect(buttons[10]).toHaveAccessibleName('Score 10 of 10');
  });

  it('choosing 0 calls onChange(0), and a value of 0 is pressed and holds the tab stop', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<ScoreButtonGroup value={null} onChange={onChange} label="Test score" min={0} />);
    await user.click(score(0));
    expect(onChange).toHaveBeenCalledWith(0);

    rerender(<ScoreButtonGroup value={0} onChange={onChange} label="Test score" min={0} />);
    expect(score(0)).toHaveAttribute('aria-pressed', 'true');
    expect(score(1)).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toEqual([score(0)]);
  });

  it('the digit 0 sets 0, End goes to 10, Home to 0, and the arrows wrap over 11', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ScoreButtonGroup value={null} onChange={onChange} label="Test score" min={0} />);

    await user.tab();
    expect(score(0)).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(score(10)).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(score(0)).toHaveFocus();
    await user.keyboard('{End}');
    expect(score(10)).toHaveFocus();
    await user.keyboard('{Home}');
    expect(score(0)).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();

    await user.keyboard('7');
    expect(onChange).toHaveBeenLastCalledWith(7);
    await user.keyboard('0');
    expect(onChange).toHaveBeenLastCalledWith(0);
    expect(score(0)).toHaveFocus();
  });

  it('fits as many 44px columns as there is room for, so buttons never overlap at 320px', () => {
    render(<ScoreButtonGroup value={null} onChange={vi.fn()} label="Test score" min={0} />);
    expect(screen.getByRole('toolbar')).toHaveClass('grid-cols-[repeat(auto-fit,minmax(44px,1fr))]');
  });

  it('keeps a tab stop when the value is out of range', () => {
    render(<ScoreButtonGroup value={0} onChange={vi.fn()} label="Test score" />);
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toEqual([score(1)]);
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(<ScoreButtonGroup value={0} onChange={vi.fn()} label="Accessibility test" min={0} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
