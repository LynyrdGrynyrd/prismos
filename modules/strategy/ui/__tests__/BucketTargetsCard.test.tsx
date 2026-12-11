import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it, vi } from 'vitest';
import { BucketTargetsCard } from '../BucketTargetsCard';

const BUCKETS = [
  { id: 'b1', name: 'Incremental', targetAllocationPercent: 60 },
  { id: 'b2', name: 'Adjacent', targetAllocationPercent: 40 },
];

function renderCard() {
  return render(
    <BucketTargetsCard
      buckets={BUCKETS}
      inputs={{ b1: '60', b2: '40' }}
      onInputChange={vi.fn()}
      total={100}
      totalValid
    />,
  );
}

describe('BucketTargetsCard (S-03)', () => {
  it('shows each bucket as its name and % input, with no color swatch', () => {
    renderCard();
    for (const name of ['Incremental (%)', 'Adjacent (%)']) {
      const row = screen.getByLabelText(name).parentElement;
      expect(row?.children).toHaveLength(2);
      expect(row?.querySelector('[style]')).toBeNull();
    }
    expect(screen.getByLabelText('Incremental (%)')).toHaveValue(60);
  });

  it('marks the total with an icon as well as a color, valid or not', () => {
    const { rerender } = renderCard();
    expect(screen.getByText(/^Total: 100%/).querySelector('svg')).not.toBeNull();
    rerender(
      <BucketTargetsCard buckets={BUCKETS} inputs={{ b1: '65', b2: '40' }} onInputChange={vi.fn()} total={105} totalValid={false} />,
    );
    expect(screen.getByText(/^Total: 105%/).querySelector('svg')).not.toBeNull();
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = renderCard();
    expect(await axe(container)).toHaveNoViolations();
  });
});
