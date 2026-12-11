import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it, vi } from 'vitest';
import { MoneyInput } from '../MoneyInput';

function Harness({ initial, onValue }: { initial: number | string; onValue: (v: number | string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <label htmlFor="m">Cost</label>
      <MoneyInput
        id="m"
        value={value}
        onChange={(v) => {
          setValue(v);
          onValue(v);
        }}
      />
      <button type="button">Elsewhere</button>
    </>
  );
}

describe('MoneyInput (U-24)', () => {
  it('shows grouped digits, keeps the text as typed while focused, and regroups on blur', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness initial={1400000} onValue={onValue} />);
    const input = screen.getByLabelText('Cost');
    expect(input).toHaveValue('1,400,000');
    await user.click(input);
    expect(input).toHaveValue('1,400,000');
    await user.keyboard('{Backspace}{Backspace}{Backspace}');
    expect(input).toHaveValue('1,400,');
    expect(onValue).toHaveBeenLastCalledWith(1400);
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(input).toHaveValue('1,400');
  });

  it('hands the form a number when "1,400,000" is typed, and shows it grouped on blur', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness initial="" onValue={onValue} />);
    const input = screen.getByLabelText('Cost');
    await user.type(input, '1,400,000');
    expect(onValue).toHaveBeenLastCalledWith(1400000);
    await user.tab();
    expect(input).toHaveValue('1,400,000');
  });

  it('keeps decimals and negatives', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness initial="" onValue={onValue} />);
    await user.type(screen.getByLabelText('Cost'), '-2500.5');
    expect(onValue).toHaveBeenLastCalledWith(-2500.5);
    await user.tab();
    expect(screen.getByLabelText('Cost')).toHaveValue('-2,500.5');
  });

  it('passes partial text through, so the form schema can reject it', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness initial="" onValue={onValue} />);
    await user.type(screen.getByLabelText('Cost'), '-');
    expect(onValue).toHaveBeenLastCalledWith('-');
    await user.clear(screen.getByLabelText('Cost'));
    expect(onValue).toHaveBeenLastCalledWith('');
  });

  it('replaces the whole amount when typing after Tab selects it', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(
      <>
        <button type="button">Before</button>
        <Harness initial={900000} onValue={onValue} />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Before' }));
    await user.tab();
    const input = screen.getByLabelText('Cost') as HTMLInputElement;
    expect(input).toHaveFocus();
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, input.value.length]);
    await user.keyboard('5');
    expect(onValue).toHaveBeenLastCalledWith(5);
  });

  it('ignores keystrokes that cannot be part of an amount, as a number field does', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness initial="" onValue={onValue} />);
    await user.type(screen.getByLabelText('Cost'), '12abc3');
    expect(screen.getByLabelText('Cost')).toHaveValue('123');
    expect(onValue).toHaveBeenLastCalledWith(123);
  });

  it('takes a pasted amount with a currency sign', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness initial="" onValue={onValue} />);
    await user.click(screen.getByLabelText('Cost'));
    await user.paste('$1,400,000');
    expect(onValue).toHaveBeenLastCalledWith(1400000);
  });

  it('is a text field with a decimal keypad', () => {
    render(<Harness initial={5} onValue={vi.fn()} />);
    const input = screen.getByLabelText('Cost');
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('inputmode', 'decimal');
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(<Harness initial={1400000} onValue={vi.fn()} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
