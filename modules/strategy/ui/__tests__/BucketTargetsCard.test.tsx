import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { BucketTargetsCard } from '../BucketTargetsCard';

const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('sonner', () => ({ toast }));

const BUCKETS = [
  { id: 'b1', name: 'Incremental', targetAllocationPercent: 30 },
  { id: 'b2', name: 'Adjacent', targetAllocationPercent: 30 },
  { id: 'b3', name: 'Transformational', targetAllocationPercent: 40 },
];
const updateBucketTargets = vi.fn();

async function replace(label: string, value: string) {
  const input = screen.getByLabelText(label);
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

describe('BucketTargetsCard (S-03, S-06)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useStore.setState((state) => ({
      portfolioSettings: { ...state.portfolioSettings, strategicBuckets: BUCKETS },
      updateBucketTargets,
    }));
  });

  it('shows each bucket as its name and % input, with no color swatch', () => {
    render(<BucketTargetsCard />);
    for (const name of ['Incremental (%)', 'Adjacent (%)']) {
      const row = screen.getByLabelText(name).parentElement;
      expect(row?.children).toHaveLength(2);
      expect(row?.querySelector('[style]')).toBeNull();
    }
    expect(screen.getByLabelText('Incremental (%)')).toHaveValue(30);
  });

  it('marks the total with an icon as well as a color, valid or not', async () => {
    render(<BucketTargetsCard />);
    expect(screen.getByText(/^Total: 100%/).querySelector('svg')).not.toBeNull();
    await replace('Incremental (%)', '35');
    expect(screen.getByText(/^Total: 105%/).querySelector('svg')).not.toBeNull();
  });

  it('blocks Save until the targets sum to 100%', async () => {
    render(<BucketTargetsCard />);

    await replace('Incremental (%)', '20');
    expect(screen.getByText('Total: 90% (must be 100%)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(toast.error).toHaveBeenCalledWith('Bucket targets must sum to 100%');
    expect(updateBucketTargets).not.toHaveBeenCalled();
  });

  it('saves new targets once they sum to 100%', async () => {
    render(<BucketTargetsCard />);

    await replace('Incremental (%)', '20');
    await replace('Transformational (%)', '50');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(updateBucketTargets).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'b1', targetAllocationPercent: 20 }),
      expect.objectContaining({ id: 'b2', targetAllocationPercent: 30 }),
      expect.objectContaining({ id: 'b3', targetAllocationPercent: 50 }),
    ]);
    expect(toast.success).toHaveBeenCalledWith('Bucket targets saved');
  });

  it('writes nothing when Save finds no change', async () => {
    render(<BucketTargetsCard />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(updateBucketTargets).not.toHaveBeenCalled();
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(<BucketTargetsCard />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
