import { render, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useStore } from '@/composition/store';

vi.mock('@/platform/runtime/auth-flag', () => ({ isAuthEnabled: () => true }));
vi.mock('@/composition/data/dal-factory', () => ({
  createDAL: () => ({
    settings: { get: vi.fn().mockRejectedValue(Object.assign(new Error('DAL API error 401'), { status: 401 })) },
  }),
}));

import { StoreProvider } from '../StoreProvider';

describe('StoreProvider in DB mode', () => {
  const location = Object.getOwnPropertyDescriptor(window, 'location');

  afterEach(() => {
    if (location) Object.defineProperty(window, 'location', location);
  });

  // D-06: a page loaded after sign-out toasted "Starting fresh" and kept the previous user's store.
  it('sends a signed-out visitor to sign in instead of starting fresh', async () => {
    const replace = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { replace, pathname: '/pipeline', origin: 'http://localhost' },
    });
    const toastError = vi.spyOn(toast, 'error');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    useStore.setState({ isHydrated: false });

    render(<StoreProvider>{null}</StoreProvider>);

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(String(replace.mock.calls[0]?.[0])).toBe('http://localhost/sign-in?callbackUrl=%2Fpipeline');
    expect(toastError).not.toHaveBeenCalled();
    expect(useStore.getState().isHydrated).toBe(false);
  });
});
