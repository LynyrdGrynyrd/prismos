import { render, screen, waitFor } from '@testing-library/react';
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
/** Resolves whether the targets were stored. */
const updateBucketTargets = vi.fn((_buckets: unknown) => Promise.resolve(true));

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
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Bucket targets saved'));
  });

  it('does not say saved when the write is refused (C-17)', async () => {
    updateBucketTargets.mockImplementationOnce(() => Promise.resolve(false));
    render(<BucketTargetsCard />);
    await replace('Incremental (%)', '20');
    await replace('Transformational (%)', '50');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(updateBucketTargets).toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('writes nothing when Save finds no change', async () => {
    render(<BucketTargetsCard />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(updateBucketTargets).not.toHaveBeenCalled();
  });

  it('flags each target outside 0-100 on its own field, not as a bad total (A-17)', async () => {
    render(<BucketTargetsCard />);
    await replace('Incremental (%)', '105');
    await replace('Adjacent (%)', '-5');
    await replace('Transformational (%)', '0');
    // 105 - 5 + 0 = 100: the sum is fine, the fields are not.
    expect(screen.getByText(/^Total: 100%$/)).toBeInTheDocument();
    for (const label of ['Incremental (%)', 'Adjacent (%)']) {
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription('Enter a target from 0 to 100.');
    }
    expect(screen.getByLabelText('Transformational (%)')).toHaveAttribute('aria-invalid', 'false');

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(toast.error).toHaveBeenCalledWith('Each bucket target must be from 0 to 100%');
    expect(screen.getByLabelText('Incremental (%)')).toHaveFocus();
    expect(updateBucketTargets).not.toHaveBeenCalled();
  });

  it('shows a total that is not whole with its decimals, so 100.4 does not read as 100 (A-17)', async () => {
    render(<BucketTargetsCard />);
    await replace('Incremental (%)', '30.4');
    expect(screen.getByText('Total: 100.4% (must be 100%)')).toBeInTheDocument();
  });

  it('flags an emptied field once Save is tried (A-17)', async () => {
    render(<BucketTargetsCard />);
    await userEvent.clear(screen.getByLabelText('Adjacent (%)'));
    expect(screen.getByLabelText('Adjacent (%)')).toHaveAttribute('aria-invalid', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByLabelText('Adjacent (%)')).toHaveAttribute('aria-invalid', 'true');
  });

  it('lines the inputs up in one label column (A-32)', () => {
    render(<BucketTargetsCard />);
    const rows = ['Incremental (%)', 'Transformational (%)'].map((label) => screen.getByLabelText(label).parentElement!);
    for (const row of rows) expect(row).toHaveClass('grid-cols-subgrid');
    expect(rows[0]!.parentElement).toBe(rows[1]!.parentElement);
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(<BucketTargetsCard />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
