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
  it('shows grouped digits when not focused and plain digits while focused', async () => {
    const user = userEvent.setup();
    render(<Harness initial={1400000} onValue={vi.fn()} />);
    const input = screen.getByLabelText('Cost');
    expect(input).toHaveValue('1,400,000');
    await user.click(input);
    expect(input).toHaveValue('1400000');
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(input).toHaveValue('1,400,000');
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

  it('passes text that is not a number through, so the form schema can reject it', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness initial="" onValue={onValue} />);
    await user.type(screen.getByLabelText('Cost'), 'abc');
    expect(onValue).toHaveBeenLastCalledWith('abc');
    await user.clear(screen.getByLabelText('Cost'));
    expect(onValue).toHaveBeenLastCalledWith('');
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
