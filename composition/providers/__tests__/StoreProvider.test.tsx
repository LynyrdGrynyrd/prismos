import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useStore } from '@/composition/store';
import { resetDALForTests } from '@/composition/store/dal-provider';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';

import { StoreProvider } from '../StoreProvider';

// The demo data is about 100 KB of modules; a returning visitor must not load it.
vi.mock('@/composition/demo/demo-sets', () => {
  throw new Error('the demo data was loaded');
});

describe('StoreProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    useStore.setState({ isHydrated: false, prismProjects: [] });
  });

  it('hydrates a returning visitor without loading the demo data', async () => {
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true }));
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([makeProject()]));
    const error = vi.spyOn(console, 'error');

    render(
      <StoreProvider>
        <p>Loaded</p>
      </StoreProvider>,
    );

    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    expect(screen.getByText('Loaded')).toBeInTheDocument();
    expect(useStore.getState().prismProjects.map((p) => p.id)).toEqual(['proj-1']);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
