import { describe, expect, it, vi, beforeEach } from 'vitest';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
    get length() {
      return Object.keys(store).length;
    },
    key: vi.fn(),
  };
})();

Object.defineProperty(global, 'localStorage', { value: localStorageMock });

// Must import after localStorage mock
import { useStore } from '@/composition/store';

describe('SettingsSlice', () => {
  beforeEach(() => {
    localStorageMock.clear();
    vi.clearAllMocks();
    // Reset store state
    useStore.setState({ theme: 'light', tourCompleted: false, welcomeDismissed: false });
  });

  it('starts with tourCompleted=false', () => {
    expect(useStore.getState().tourCompleted).toBe(false);
  });

  it('completeTour sets tourCompleted=true', () => {
    useStore.getState().completeTour();
    expect(useStore.getState().tourCompleted).toBe(true);
  });

  it('completeTour persists to localStorage', () => {
    useStore.getState().completeTour();
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'prismos-ui-settings',
      expect.stringContaining('"tourCompleted":true'),
    );
  });

  it('toggleTheme switches from light to dark', () => {
    expect(useStore.getState().theme).toBe('light');
    useStore.getState().toggleTheme();
    expect(useStore.getState().theme).toBe('dark');
  });

  it('toggleTheme persists to localStorage', () => {
    useStore.getState().toggleTheme();
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'prismos-ui-settings',
      expect.stringContaining('"theme":"dark"'),
    );
  });

  it('loadUiSettings hydrates from localStorage', () => {
    localStorageMock.setItem(
      'prismos-ui-settings',
      JSON.stringify({ theme: 'dark', tourCompleted: true }),
    );
    useStore.getState().loadUiSettings();
    expect(useStore.getState().theme).toBe('dark');
    expect(useStore.getState().tourCompleted).toBe(true);
  });

  it('shows the welcome strip until dismissWelcome, which persists the choice (U-18)', () => {
    expect(useStore.getState().welcomeDismissed).toBe(false);
    useStore.getState().dismissWelcome();
    expect(useStore.getState().welcomeDismissed).toBe(true);
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'prismos-ui-settings',
      expect.stringContaining('"welcomeDismissed":true'),
    );
  });

  it('keeps settings saved before the welcome flag existed (U-18)', () => {
    localStorageMock.setItem('prismos-ui-settings', JSON.stringify({ theme: 'dark', tourCompleted: true }));
    useStore.getState().loadUiSettings();
    expect(useStore.getState()).toMatchObject({ theme: 'dark', tourCompleted: true, welcomeDismissed: false });
  });

  it('folds the old welcome-card key into the settings once (U-18)', () => {
    localStorageMock.setItem('prismos-ui-settings', JSON.stringify({ theme: 'dark', tourCompleted: false }));
    localStorageMock.setItem('prismos-welcome-dismissed', 'true');
    useStore.getState().loadUiSettings();
    expect(useStore.getState()).toMatchObject({ theme: 'dark', welcomeDismissed: true });
    expect(localStorageMock.getItem('prismos-welcome-dismissed')).toBeNull();
    expect(JSON.parse(String(localStorageMock.getItem('prismos-ui-settings')))).toMatchObject({
      theme: 'dark',
      welcomeDismissed: true,
    });
  });

  it('loadUiSettings falls back to defaults on invalid data', () => {
    localStorageMock.setItem('prismos-ui-settings', 'invalid json{');
    useStore.getState().loadUiSettings();
    expect(useStore.getState().theme).toBe('light');
    expect(useStore.getState().tourCompleted).toBe(false);
  });
});
